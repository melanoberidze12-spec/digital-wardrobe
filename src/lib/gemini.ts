import { Background, GoogleGenAI, Modality, ThinkingLevel, type GenerateContentParameters } from "@google/genai";
import { CATEGORIES, FORMALITIES, type Category, type Formality } from "./types";


export const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Transparent output exists only in v1beta. The SDK defaults to v1, which rejects the option.
const imageAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_IMAGE_API_KEY,
  httpOptions: { apiVersion: "v1beta" },
});

export const MODEL = "gemini-3.5-flash-lite";
// Used when the main model is busy. Also on the free tier.
const FALLBACK_MODEL = "gemini-3.5-flash";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Errors worth retrying: 429 = too many requests right now, 500/503 = Google's side is busy.
function isTemporary(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  return status === 429 || status === 500 || status === 503;
}

// Calls Gemini, but doesn't give up on the first "busy" answer:
// main model → wait 1.5 s → main model again → fallback model.
export async function generate(params: Omit<GenerateContentParameters, "model">) {
  const attempts = [MODEL, MODEL, FALLBACK_MODEL];
  for (let i = 0; i < attempts.length; i++) {
    try {
      return await ai.models.generateContent({ ...params, model: attempts[i] });
    } catch (err) {
      const last = i === attempts.length - 1;
      if (!isTemporary(err) || last) throw err; // a real error (e.g. wrong key): stop now
      console.warn(`Gemini busy (${attempts[i]}), retrying…`);
      await wait(1500);
    }
  }
  throw new Error("unreachable");
}

export type ItemGuess = {
  name: string;
  category: Category;
  color: string;
  warmth: 1 | 2 | 3;
  formality: Formality;
  weightKg: number;
};

const schema = {
  type: "object",
  properties: {
    // Listed first on purpose: describing the construction before naming the item stops the
    // model from calling every long hanging piece of fabric a skirt.
    construction: {
      type: "string",
      description: "Visible waistband, zip, darts, side seams, sleeves or straps; or 'plain flat cloth' if there are none",
    },
    name: { type: "string", description: "Short shop-style name, e.g. 'Brown satin midi skirt'" },
    category: { type: "string", enum: [...CATEGORIES] },
    color: { type: "string", description: "Main colour in plain words, e.g. 'chocolate brown'" },
    warmth: { type: "integer", enum: [1, 2, 3], description: "1 light, 2 medium, 3 warm" },
    formality: { type: "string", enum: [...FORMALITIES] },
    weightKg: { type: "number", description: "Estimated weight in kg" },
  },
  required: ["construction", "name", "category", "color", "warmth", "formality", "weightKg"],
};

export async function describeClothing(photo: { data: string; mimeType: string }): Promise<ItemGuess> {
  const response = await generate({
    contents: [
      { inlineData: photo },
      {
        text:
          "This photo shows ONE piece of clothing, a bag or an accessory (headscarves count as 'scarf', hats and caps as 'accessory', handbags and backpacks as 'bag'). " +
          "First look at how it is made. A hijab or headscarf is a plain flat rectangle or square of fabric: straight sides, " +
          "thin hemmed edges, and no waistband, zip, darts or shaping. It is often photographed folded over a hanger bar, " +
          "where it hangs like a long straight panel and is easily mistaken for a skirt. Call that a hijab, category 'scarf'. " +
          "Choose a skirt only if you can see a waistband, zip, clips holding a waist, a shaped waist-to-hip line or a flared cut. " +
          "Describe it for a digital wardrobe. Estimate a realistic weight for packing " +
          "(e.g. t-shirt 0.15, shirt 0.2, skirt 0.3, jeans 0.6, jacket 0.7, coat 1.2, scarf 0.1, hat 0.1).",
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: schema,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL }, // a simple task: answer fast, think as little as possible
    },
  });

  const guess = JSON.parse(response.text ?? "{}");

  return {
    name: String(guess.name ?? "").slice(0, 80) || "New item",
    category: CATEGORIES.includes(guess.category) ? guess.category : "top",
    color: String(guess.color ?? "").slice(0, 40) || "unknown",
    warmth: [1, 2, 3].includes(guess.warmth) ? guess.warmth : 2,
    formality: FORMALITIES.includes(guess.formality) ? guess.formality : "casual",
    weightKg: Math.min(5, Math.max(0.05, Math.round(Number(guess.weightKg) * 20) / 20 || 0.3)),
  };
}

// ---------- "Make it neat": the PAID image model ----------
// The only Gemini image model that can return real transparency.
const IMAGE_MODEL = "gemini-nano-banana-3";

const NEAT_SUBJECT: Record<Category, string> = {
  top: "The photo shows a top.",
  bottom: "The photo shows a skirt or trousers.",
  outerwear: "The photo shows a jacket or coat.",
  dress: "The photo shows a dress.",
  scarf:
    "The photo shows a hijab (headscarf): one flat rectangular piece of fabric. It is NOT a skirt or any sewn garment. " +
    "Show only the fabric, folded lengthwise and hanging in soft natural drapes with its plain hemmed edges visible. " +
    "Do not add a waistband, seams, shaping or a flared cut.",
  shoes: "The photo shows a pair of shoes.",
  bag: "The photo shows a bag.",
  accessory: "The photo shows a fashion accessory.",
};

type Photo = { data: string; mimeType: string };

type NeatOptions = {
  /** What the user wants to be different, in their own words, e.g. "The necklace is gold, not silver". */
  change?: string;
  /** An earlier result to correct. Only used with `change`; without it the photo is redrawn from scratch. */
  previous?: Photo;
};

/**
 * Redraws a garment photo as a smooth, front-facing cutout on a transparent background.
 * The category comes from the user, because the model redraws whatever it believes it sees.
 * With `change` and `previous` it edits that earlier result, so that everything else stays as it was.
 * Every call is billed. Returns base64 PNG data.
 */
export async function makeNeatPhoto(photo: Photo, category: Category, { change, previous }: NeatOptions = {}) {
  const correcting = change && previous;
  // Naming any background colour here leaves coloured fringes along the edges.
  const redraw =
    `${NEAT_SUBJECT[category]} ` +
    "Isolate this SAME item as a centered standalone cutout on a transparent background: " +
    "front view, neatly smoothed with no wrinkles, soft even light. " +
    "Remove the hanger, any person, and all shadows. " +
    "Keep the exact colour, fabric, pattern, length and every detail. " +
    "Crisp silhouette edges, no outline, no glow, no text." +
    (change ? ` The owner of the item says: "${change}". Where this differs from what you see or from the above, the owner is right.` : "");
  const correct =
    "The first image is a cutout of a fashion item, the second is the original photo of the same item. " +
    `Edit the first image. The owner of the item asks for this change: "${change}". ` +
    "Change only that. Keep the shape, size, position, material, pattern and every other detail of the first image exactly as they are. " +
    "Use the second image only to check what the real item looks like; if it seems to contradict the owner, the owner is right. " +
    "Keep the transparent background and crisp silhouette edges, no outline, no glow, no text.";

  const response = await imageAi.models.generateContent({
    model: IMAGE_MODEL,
    contents: [
      ...(correcting ? [{ inlineData: previous }] : []),
      { inlineData: photo },
      { text: correcting ? correct : redraw },
    ],
    config: {
      responseModalities: [Modality.IMAGE],
      imageConfig: { background: Background.TRANSPARENT, imageSize: "1K", aspectRatio: "3:4" },
    },
  });

  // The answer contains "parts"; the image is the part with inlineData.
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const image = parts.find((p) => p.inlineData?.data && !p.thought)?.inlineData;
  if (!image?.data) throw new Error("No image in the response");
  return { data: image.data, mimeType: image.mimeType ?? "image/png" };
}

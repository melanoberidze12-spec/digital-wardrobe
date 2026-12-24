import { GoogleGenAI, Modality, ThinkingLevel, type GenerateContentParameters } from "@google/genai";
import { CATEGORIES, FORMALITIES, type Category, type Formality } from "./types";


export const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const imageAi = new GoogleGenAI({ apiKey: process.env.GEMINI_IMAGE_API_KEY });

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
    name: { type: "string", description: "Short shop-style name, e.g. 'Brown satin midi skirt'" },
    category: { type: "string", enum: [...CATEGORIES] },
    color: { type: "string", description: "Main colour in plain words, e.g. 'chocolate brown'" },
    warmth: { type: "integer", enum: [1, 2, 3], description: "1 light, 2 medium, 3 warm" },
    formality: { type: "string", enum: [...FORMALITIES] },
    weightKg: { type: "number", description: "Estimated weight in kg" },
  },
  required: ["name", "category", "color", "warmth", "formality", "weightKg"],
};

export async function describeClothing(photo: { data: string; mimeType: string }): Promise<ItemGuess> {
  const response = await generate({
    contents: [
      { inlineData: photo },
      {
        text:
          "This photo shows ONE piece of clothing, a bag or an accessory (headscarves count as 'scarf', handbags and backpacks as 'bag'). " +
          "Describe it for a digital wardrobe. Estimate a realistic weight for packing " +
          "(e.g. t-shirt 0.15, shirt 0.2, skirt 0.3, jeans 0.6, jacket 0.7, coat 1.2, scarf 0.1).",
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
const IMAGE_MODEL = "gemini-3.1-flash-image";

export async function makeShopPhoto(photo: { data: string; mimeType: string }) {
    const response = await imageAi.models.generateContent({
    model: IMAGE_MODEL,
    contents: [
      { inlineData: photo },
      {
        text:
          "Turn this into a clean online-shop product photo of the SAME garment: " +
          "front view, neatly smoothed with no wrinkles, on a plain light grey background, soft even studio light, " +
          "no person, no hanger clutter, no text. Keep the exact colour, fabric, pattern, length and every detail. " +
          "Square image.",
      },
    ],
    config: { responseModalities: [Modality.IMAGE] },
  });

  // The answer contains "parts"; the image is the part with inlineData.
  const parts = response.candidates?.[0]?.content?.parts ?? [];
  const image = parts.find((p) => p.inlineData?.data)?.inlineData;
  if (!image?.data) throw new Error("No image in the response");
  return { data: image.data, mimeType: image.mimeType ?? "image/png" };
}
import { ThinkingLevel } from "@google/genai";
import { generate } from "./gemini";
import type { DayWeather, Item } from "./types";

export type Outfit = { title: string; occasion: string; items: Item[]; note: string };
export type MissingPiece = { description: string; why: string; shopUrl: string };
export type TripPlan = {
  outfits: Outfit[];
  packing: Item[];     
  packingKg: number;
  missingPiece: MissingPiece | null;
  tips: string[];
};

type TripInput = {
  items: Item[];
  days: DayWeather[];
  place: string;
  kg: number;
  plans: string;
  headscarf: boolean;
};

const schema = {
  type: "object",
  properties: {
    outfits: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string", description: "Short name, e.g. 'City walk'" },
          occasion: { type: "string", description: "When to wear it, e.g. 'daytime sightseeing'" },
          itemIds: { type: "array", items: { type: "string" } },
          note: { type: "string", description: "One short styling tip" },
        },
        required: ["title", "occasion", "itemIds", "note"],
      },
    },
    missingPiece: {
      type: "object",
      nullable: true,
      properties: {
        description: { type: "string", description: "What to buy, e.g. 'cream knit cardigan'" },
        why: { type: "string", description: "Which outfits it completes" },
        searchQuery: { type: "string", description: "Shopping search words" },
      },
      required: ["description", "why", "searchQuery"],
    },
    tips: { type: "array", items: { type: "string" } },
  },
  required: ["outfits", "missingPiece", "tips"],
};

export async function planTrip(trip: TripInput): Promise<TripPlan> {
  const wardrobe = trip.items.map((i) => ({
    id: i.id, name: i.name, category: i.category, color: i.color,
    warmth: i.warmth, formality: i.formality, weightKg: i.weightKg,
  }));
  const weather = trip.days.map((d) => `${d.date}: ${d.min}–${d.max}°C, rain ${d.rainChance}%`);

  const prompt = [
    `Plan travel outfits for a trip to ${trip.place} (${trip.days.length} days).`,
    `Weather:\n${weather.join("\n")}`,
    `Plans: ${trip.plans || "not specified"}.`,
    `Luggage limit: ${trip.kg} kg for clothes.`,
    trip.headscarf ? "The traveller wears a headscarf: every outfit must include one item from the 'scarf' category, if any exist." : "",
    "Rules:",
    "- Use ONLY items from the wardrobe below, by id. Never invent items.",
    "- Make up to 5 different outfits. Re-using the same pieces in several outfits is good: fewer pieces to pack.",
    "- Each outfit needs a top and a bottom, or a dress. Add outerwear when it's cool (below about 15°C).",
    "- Add a bag, shoes or an accessory to an outfit when one fits the occasion.",
    "- Every outfit must differ from the others by at least one piece. With few clothes, make fewer outfits rather than repeats.",
    "- Match colours and formality. Fit the outfits to the plans.",
    "- If one missing piece would clearly complete more outfits, describe it in missingPiece; otherwise null.",
    "- tips: up to 3 short packing tips for this weather.",
    `Wardrobe:\n${JSON.stringify(wardrobe)}`,
  ].filter(Boolean).join("\n");

  const response = await generate({
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: schema,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }, 
    },
  });
  const raw = JSON.parse(response.text ?? "{}");

  const byId = new Map(trip.items.map((i) => [i.id, i]));
  const outfits: Outfit[] = (Array.isArray(raw.outfits) ? raw.outfits : [])
    .slice(0, 5)
    .map((o: { title?: string; occasion?: string; itemIds?: string[]; note?: string }) => ({
      title: String(o.title ?? "Outfit"),
      occasion: String(o.occasion ?? ""),
      note: String(o.note ?? ""),
      items: [...new Set(o.itemIds ?? [])].map((id) => byId.get(id)).filter((i): i is Item => Boolean(i)),
    }))
    .filter((o: Outfit) => o.items.length >= 2);

  const packing = [...new Map(outfits.flatMap((o) => o.items).map((i) => [i.id, i])).values()];
  const packingKg = Math.round(packing.reduce((sum, i) => sum + i.weightKg, 0) * 100) / 100;

  const mp = raw.missingPiece;
  const missingPiece = mp?.description
    ? {
        description: String(mp.description),
        why: String(mp.why ?? ""),
        shopUrl: `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(String(mp.searchQuery || mp.description))}`,
      }
    : null;

  const tips = (Array.isArray(raw.tips) ? raw.tips : []).slice(0, 3).map(String);
  return { outfits, packing, packingKg, missingPiece, tips };
}
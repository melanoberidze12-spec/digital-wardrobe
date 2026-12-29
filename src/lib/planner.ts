import { ThinkingLevel } from "@google/genai";
import { generate } from "./gemini";
import type { DayWeather, Item } from "./types";

export type MissingPiece = { description: string; why: string; shopUrl: string };

export type PlannedDay = {
  date: string;
  /** What happens that day: the traveller's own words, or a suggestion where they gave none. */
  activity: string;
  title: string;
  note: string;
  itemIds: string[];
};

export type TripPlan = {
  days: PlannedDay[];
  missingPiece: MissingPiece | null;
  tips: string[];
};

type TripInput = {
  /** The clothes to plan with. */
  items: Item[];
  /** Owned but not picked for this trip. Never used in outfits, only to avoid suggesting to buy them. */
  leftAtHome: Item[];
  /** `plan` is what the traveller wants to do that day; empty when not specified. */
  days: (DayWeather & { plan: string })[];
  /** Days of the same trip whose outfit is final, with the names of its pieces. */
  settledDays: { date: string; pieces: string[] }[];
  place: string;
  kg: number;
  plans: string;
  headscarf: boolean;
};

const schema = {
  type: "object",
  properties: {
    days: {
      type: "array",
      items: {
        type: "object",
        properties: {
          date: { type: "string", description: "The day's date exactly as given, YYYY-MM-DD" },
          activity: { type: "string", description: "What the day is for, max 6 words, e.g. 'Sightseeing in Valletta'" },
          title: { type: "string", description: "Short outfit name, e.g. 'City walk'" },
          itemIds: { type: "array", items: { type: "string" } },
          note: { type: "string", description: "One short styling tip" },
        },
        required: ["date", "activity", "title", "itemIds", "note"],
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
  required: ["days", "missingPiece", "tips"],
};

type RawDay = { date?: string; activity?: string; title?: string; itemIds?: string[]; note?: string };

/**
 * Plans one outfit per trip day from the traveller's own clothes.
 * The result always has exactly one entry per requested day. A day the model skipped comes back
 * without pieces, for the traveller to fill in.
 */
export async function planTrip(trip: TripInput): Promise<TripPlan> {
  const wardrobe = trip.items.map((i) => ({
    id: i.id, name: i.name, category: i.category, color: i.color,
    warmth: i.warmth, formality: i.formality, weightKg: i.weightKg,
  }));
  const days = trip.days.map(
    (d) => `${d.date}: ${d.min}–${d.max}°C, rain ${d.rainChance}%, plan: ${d.plan || "not specified"}`,
  );

  const prompt = [
    `Plan one travel outfit for each of the ${trip.days.length} days below, for a trip to ${trip.place}.`,
    `Days:\n${days.join("\n")}`,
    trip.settledDays.length > 0
      ? `These days are already decided. Don't return them, but re-use their pieces where it makes sense:\n${trip.settledDays.map((d) => `${d.date}: ${d.pieces.join(", ")}`).join("\n")}`
      : "",
    `Wishes for the whole trip: ${trip.plans || "not specified"}.`,
    `Luggage limit: ${trip.kg} kg for clothes.`,
    trip.headscarf ? "The traveller wears a headscarf: every outfit must include one item from the 'scarf' category, if any exist." : "",
    "Rules:",
    "- Return every day above exactly once, in the same order.",
    "- Where a day has a plan, keep it as the activity. Otherwise suggest one that suits the place, the weather and the wishes.",
    "- Use ONLY items from the wardrobe below, by id. Never invent items.",
    "- Each outfit needs a top and a bottom, or a dress. Add outerwear when it's cool (below about 15°C).",
    "- Add a bag, shoes or an accessory to an outfit when one fits the activity.",
    "- Re-use pieces across days to pack less, but don't repeat the whole outfit of the day before.",
    "- Match colours and formality. Fit each outfit to that day's weather and activity.",
    "- If one missing piece would clearly complete more outfits, describe it in missingPiece; otherwise null.",
    trip.leftAtHome.length > 0
      ? `- The traveller also owns these but is leaving them at home. Don't use them, and don't suggest buying anything similar: ${trip.leftAtHome.map((i) => i.name).join(", ")}.`
      : "",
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

  const ownedIds = new Set(trip.items.map((i) => i.id));
  const rawDays: RawDay[] = Array.isArray(raw.days) ? raw.days : [];
  const planned = trip.days.map(({ date, plan }): PlannedDay => {
    const day = rawDays.find((d) => d.date === date);
    return {
      date,
      activity: (plan || String(day?.activity ?? "")).slice(0, 200),
      title: String(day?.title ?? "").slice(0, 80),
      note: String(day?.note ?? "").slice(0, 300),
      itemIds: [...new Set(day?.itemIds ?? [])].filter((id) => ownedIds.has(id)),
    };
  });
  if (planned.every((day) => day.itemIds.length === 0)) throw new Error("The plan contains no usable outfits");

  const mp = raw.missingPiece;
  const missingPiece = mp?.description
    ? {
        description: String(mp.description),
        why: String(mp.why ?? ""),
        shopUrl: `https://www.google.com/search?tbm=shop&q=${encodeURIComponent(String(mp.searchQuery || mp.description))}`,
      }
    : null;

  const tips = (Array.isArray(raw.tips) ? raw.tips : []).slice(0, 3).map(String);
  return { days: planned, missingPiece, tips };
}

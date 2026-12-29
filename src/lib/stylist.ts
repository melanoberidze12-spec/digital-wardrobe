import { ThinkingLevel } from "@google/genai";
import { generate } from "./gemini";
import type { ItemValues } from "./itemInput";
import { addPiece } from "./outfit";
import type { Category, Item } from "./types";

/** An outfit around a piece from a shop. `pieceIds` holds only the clothes the user already owns. */
export type FindOutfit = { title: string; note: string; pieceIds: string[] };

export type FindCheck = {
  /** Complete outfits the piece makes possible. Empty means it isn't worth buying. */
  outfits: FindOutfit[];
  reason: string;
  /** Owned pieces that already do the same job. */
  similarIds: string[];
};

export const MAX_FIND_OUTFITS = 3;

const FIND_ID = "find";

const schema = {
  type: "object",
  properties: {
    outfits: {
      type: "array",
      items: {
        type: "object",
        properties: {
          title: { type: "string", description: "Short outfit name, e.g. 'Office day'" },
          itemIds: { type: "array", items: { type: "string" }, description: "Wardrobe ids, without the new piece" },
          note: { type: "string", description: "One short sentence on why the colours and styles work" },
        },
        required: ["title", "itemIds", "note"],
      },
    },
    reason: { type: "string", description: "One or two short sentences to the shopper: why it does or doesn't fit" },
    similarItemIds: { type: "array", items: { type: "string" } },
  },
  required: ["outfits", "reason", "similarItemIds"],
};

type RawCheck = {
  outfits?: { title?: string; itemIds?: string[]; note?: string }[];
  reason?: string;
  similarItemIds?: string[];
};

/**
 * Checks whether a piece seen in a shop makes complete outfits with the user's own clothes.
 * The model only proposes. An outfit counts once the code has confirmed that it consists of
 * owned clothes and has a top and a bottom, or a dress.
 */
export async function checkFind(
  find: ItemValues,
  photo: { data: string; mimeType: string },
  items: Item[],
): Promise<FindCheck> {
  const wardrobe = items.map(({ id, name, category, color, warmth, formality }) => ({
    id, name, category, color, warmth, formality,
  }));
  const { name, category, color, warmth, formality } = find;

  const prompt = [
    "The photo shows a piece of clothing in a shop. The shopper only wants to buy it if it goes with clothes they already own.",
    `The new piece: ${JSON.stringify({ name, category, color, warmth, formality })}`,
    `Find up to ${MAX_FIND_OUTFITS} different outfits that combine it with the wardrobe below.`,
    "Rules:",
    "- Be an honest, strict stylist. Saving the shopper from a bad purchase is as useful as finding an outfit.",
    "- Suggest an outfit only if colours, patterns, style and season clearly work together. If none does, return no outfits.",
    "- Together with the new piece, each outfit needs a top and a bottom, or a dress.",
    "- At most one item per category, and none from the new piece's own category, except accessories.",
    "- Add outerwear, shoes, a bag, or a hijab / scarf from the wardrobe when it suits the outfit.",
    "- Use ONLY wardrobe ids. Never invent items.",
    "- reason: name the clothes it goes with, or say what clashes or is missing. Never mention ids.",
    "- similarItemIds: owned items of the same category that are nearly the same in colour and style; otherwise empty.",
    `Wardrobe:\n${JSON.stringify(wardrobe)}`,
  ].join("\n");

  const response = await generate({
    contents: [{ inlineData: photo }, { text: prompt }],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: schema,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });
  const raw: RawCheck = JSON.parse(response.text ?? "{}");

  const outfits = completeOutfits(raw.outfits ?? [], category, items);
  const itemsById = new Map(items.map((item) => [item.id, item]));
  // When every proposed outfit was rejected, the model's reason still praises them.
  const rejectedAll = outfits.length === 0 && (raw.outfits ?? []).length > 0;
  return {
    outfits,
    reason: rejectedAll || !raw.reason
      ? outfits.length > 0 ? "" : "Nothing you own makes a complete outfit with it."
      : String(raw.reason).slice(0, 400),
    similarIds: [...new Set(raw.similarItemIds ?? [])].filter((id) => itemsById.get(id)?.category === category),
  };
}

function completeOutfits(proposed: NonNullable<RawCheck["outfits"]>, category: Category, items: Item[]): FindOutfit[] {
  // Only the category matters to the outfit rules, so any item can stand in for the new piece.
  const find: Item = {
    id: FIND_ID, name: "", category, color: "", warmth: 1, formality: "casual", weightKg: 0, imageUrl: "",
    brand: null, price: null,
  };
  const itemsById = new Map([...items, find].map((item) => [item.id, item]));
  const seen = new Set<string>();

  return proposed
    .flatMap(({ title, note, itemIds }) => {
      let ids: string[] = [];
      // The new piece goes last, so it replaces anything that conflicts with it.
      for (const id of [...(itemIds ?? []).filter((id) => id !== FIND_ID), FIND_ID]) {
        const item = itemsById.get(id);
        if (item) ids = addPiece(ids, item, itemsById);
      }
      const categories = new Set(ids.map((id) => itemsById.get(id)?.category));
      const complete = categories.has("dress") || (categories.has("top") && categories.has("bottom"));
      const pieceIds = ids.filter((id) => id !== FIND_ID);
      const key = pieceIds.toSorted().join();
      if (!complete || pieceIds.length === 0 || seen.has(key)) return [];
      seen.add(key);
      return [{ title: String(title ?? "").slice(0, 80), note: String(note ?? "").slice(0, 300), pieceIds }];
    })
    .slice(0, MAX_FIND_OUTFITS);
}

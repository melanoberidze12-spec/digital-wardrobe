import { createClient } from "@/lib/supabase/server";
import { toItem, type ItemRow } from "./items";
import type { FindOutfit } from "./stylist";
import type { Item } from "./types";

/** A piece seen in a shop that the user hasn't decided on. It is not part of the wardrobe. */
export type Find = { item: Item; reason: string; outfits: FindOutfit[] };

type FindRow = ItemRow & { reason: string; outfits: FindOutfit[] };

/**
 * Finds kept for later, newest first. Returns null when they can't be loaded, because checking
 * a new piece must keep working without them.
 */
export async function getFinds(): Promise<Find[] | null> {
  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("shop_finds")
    .select("id, name, category, color, warmth, formality, weight_kg, image_path, reason, outfits")
    .order("created_at", { ascending: false })
    .returns<FindRow[]>();
  if (error) {
    console.error("Loading shop finds failed:", error.code, error.message);
    return null;
  }

  return rows.map((row) => ({
    item: toItem(row),
    reason: row.reason,
    outfits: row.outfits,
  }));
}

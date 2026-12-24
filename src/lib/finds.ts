import { createClient } from "@/lib/supabase/server";
import { toItem, type ItemRow } from "./items";
import type { FindOutfit } from "./stylist";
import type { Item } from "./types";

/** A piece seen in a shop that the user hasn't decided on. It is not part of the wardrobe. */
export type Find = { item: Item; reason: string; outfits: FindOutfit[] };

type FindRow = ItemRow & { reason: string; outfits: FindOutfit[] };

const LINK_SECONDS = 60 * 60;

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
  if (rows.length === 0) return [];

  const { data: links } = await supabase.storage
    .from("wardrobe")
    .createSignedUrls(rows.map((row) => row.image_path), LINK_SECONDS);
  return rows.map((row, i) => ({
    item: toItem(row, links?.[i]?.signedUrl ?? ""),
    reason: row.reason,
    outfits: row.outfits,
  }));
}

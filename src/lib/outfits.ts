import { createClient } from "@/lib/supabase/server";

export type SavedOutfit = { id: string; pieceIds: string[] };

type OutfitRow = { id: string; outfit_items: { item_id: string; position: number }[] };

/** Outfits the user built by hand, newest first. Outfits that belong to a trip day are left out. */
export async function getOutfits(): Promise<SavedOutfit[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("outfits")
    .select("id, outfit_items ( item_id, position )")
    .is("trip_day_id", null)
    .order("created_at", { ascending: false })
    .returns<OutfitRow[]>();
  if (error) throw new Error(error.message);

  return data
    .map((row) => ({
      id: row.id,
      pieceIds: row.outfit_items.toSorted((a, b) => a.position - b.position).map((piece) => piece.item_id),
    }))
    // Deleting clothes removes them from outfits too, which can leave an outfit empty.
    .filter((outfit) => outfit.pieceIds.length > 0);
}

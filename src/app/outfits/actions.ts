"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { MAX_PIECES, isPieceList } from "@/lib/outfit";
import { createClient } from "@/lib/supabase/server";

/** Saves a hand-built outfit and opens the outfit list. Returns only when something went wrong. */
export async function saveOutfit(pieceIds: string[]): Promise<{ error: string }> {
  if (!isPieceList(pieceIds)) return { error: `Pick between 1 and ${MAX_PIECES} pieces.` };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in again." };

  const { error } = await supabase.rpc("save_outfit", { p_item_ids: pieceIds });
  if (error) {
    console.error("Saving the outfit failed:", error.code, error.message);
    return { error: "Couldn't save the outfit. Try again." };
  }
  revalidatePath("/outfits");
  redirect("/outfits");
}

export async function deleteOutfit(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("outfits").delete().eq("id", String(formData.get("id")));
  if (error) console.error("Deleting the outfit failed:", error.code, error.message);
  revalidatePath("/outfits");
}

/** Turns a friend's suggestion into one of the user's own outfits. */
export async function keepSuggestion(formData: FormData) {
  const id = String(formData.get("id"));
  const supabase = await createClient();
  const { data: suggestion } = await supabase.from("outfit_suggestions").select("item_ids").eq("id", id).maybeSingle();
  if (!suggestion) return;

  // Pieces that were deleted or are no longer shared can't become part of an outfit.
  const { data: visible } = await supabase.from("items").select("id").in("id", suggestion.item_ids);
  const available = new Set(visible?.map((row) => row.id));
  const pieceIds = suggestion.item_ids.filter((pieceId: string) => available.has(pieceId));
  if (!isPieceList(pieceIds)) return;

  const { error } = await supabase.rpc("save_outfit", { p_item_ids: pieceIds });
  if (error) {
    console.error("Keeping a suggestion failed:", error.code, error.message);
    throw new Error("The outfit could not be saved");
  }
  await deleteSuggestion(formData);
}

export async function deleteSuggestion(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("outfit_suggestions").delete().eq("id", String(formData.get("id")));
  if (error) console.error("Deleting a suggestion failed:", error.code, error.message);
  revalidatePath("/outfits");
}

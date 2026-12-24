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

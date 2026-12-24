"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { describeClothing } from "@/lib/gemini";
import { isPhoto, readItemValues, uploadPhoto, type ItemValues } from "@/lib/itemInput";
import { getItems } from "@/lib/items";
import { isPieceList } from "@/lib/outfit";
import { MAX_FIND_OUTFITS, checkFind, type FindCheck, type FindOutfit } from "@/lib/stylist";
import { createClient } from "@/lib/supabase/server";

export type CheckedFind = { values: ItemValues; check: FindCheck };

/**
 * Compares a photographed piece with the user's wardrobe. Nothing is stored.
 * The details are read from the photo, unless the form already contains corrected ones.
 */
export async function checkPhoto(formData: FormData): Promise<CheckedFind | { error: string }> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in again." };

  const photo = formData.get("photo");
  if (!isPhoto(photo)) return { error: "Use a JPG, PNG or WebP photo under 8 MB." };

  try {
    const image = { data: Buffer.from(await photo.arrayBuffer()).toString("base64"), mimeType: photo.type };
    const itemsRequest = getItems();
    let values: ItemValues;
    if (formData.has("category")) {
      const corrected = readItemValues(formData);
      if ("error" in corrected) return corrected;
      values = corrected;
    } else {
      const [{ weightKg, ...guess }] = await Promise.all([describeClothing(image), itemsRequest]);
      values = { ...guess, weight_kg: weightKg };
    }

    const items = await itemsRequest;
    if (items.length === 0) return { error: "Your wardrobe is empty, so there is nothing to compare with yet." };
    return { values, check: await checkFind(values, image, items) };
  } catch (err) {
    console.error("Checking a shop find failed:", err);
    return { error: "Couldn't check this piece right now. Try again." };
  }
}

/** Keeps a checked piece on the shop page, outside the wardrobe. Returns null on success. */
export async function saveFind(formData: FormData): Promise<{ error: string } | null> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in again." };

  const values = readItemValues(formData);
  if ("error" in values) return values;
  const outfits = readOutfits(formData.get("outfits"));
  if (!outfits) return { error: "Couldn't keep this piece. Check it again first." };
  const upload = await uploadPhoto(supabase, auth.user.id, formData.get("photo"));
  if ("error" in upload) return upload;

  const reason = String(formData.get("reason") ?? "").slice(0, 400);
  const { error } = await supabase.from("shop_finds").insert({ ...values, image_path: upload.path, reason, outfits });
  if (error) {
    console.error("Saving a shop find failed:", error.code, error.message);
    await supabase.storage.from("wardrobe").remove([upload.path]);
    return { error: "Couldn't keep this piece. Try again." };
  }
  revalidatePath("/shop");
  return null;
}

/** Moves a kept piece into the wardrobe. The photo file stays where it is. */
export async function buyFind(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("buy_find", { p_find_id: String(formData.get("id")) });
  if (error) {
    console.error("Moving a shop find failed:", error.code, error.message);
    throw new Error("The piece could not be moved to the wardrobe");
  }
  revalidatePath("/wardrobe");
  redirect("/wardrobe");
}

export async function deleteFind(formData: FormData) {
  const supabase = await createClient();
  const { data: deleted, error } = await supabase
    .from("shop_finds")
    .delete()
    .eq("id", String(formData.get("id")))
    .select("image_path");
  if (error) console.error("Deleting a shop find failed:", error.code, error.message);
  else await supabase.storage.from("wardrobe").remove(deleted.map((row) => row.image_path));
  revalidatePath("/shop");
}

/** Reads the outfits sent back by the browser, or null when they aren't in the expected shape. */
function readOutfits(value: FormDataEntryValue | null): FindOutfit[] | null {
  try {
    const outfits: unknown = JSON.parse(String(value));
    if (!Array.isArray(outfits) || outfits.length > MAX_FIND_OUTFITS) return null;
    if (!outfits.every((outfit) => isPieceList(outfit?.pieceIds))) return null;
    return outfits.map(({ title, note, pieceIds }) => ({
      title: String(title ?? "").slice(0, 80),
      note: String(note ?? "").slice(0, 300),
      pieceIds,
    }));
  } catch {
    return null;
  }
}

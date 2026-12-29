"use server";


import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIES, type Category } from "@/lib/types";
import { isPhoto, readItemValues, readPurchase, uploadPhoto } from "@/lib/itemInput";
import { describeClothing, makeNeatPhoto, type ItemGuess } from "@/lib/gemini";
import { returnPicture, takePicture, type PictureLimit } from "@/lib/pictureLimit";

export type FormState = { error: string } | null;

export async function addItem(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in again." };

  const details = readItemValues(formData);
  if ("error" in details) return details;
  const purchase = readPurchase(formData);
  if ("error" in purchase) return purchase;
  const values = { ...details, ...purchase };
  const upload = await uploadPhoto(supabase, auth.user.id, formData.get("photo"));
  if ("error" in upload) return upload;

  const { error } = await supabase.from("items").insert({ ...values, image_path: upload.path });
  if (error) {
    console.error("Insert failed:", error.code, error.message);
    await supabase.storage.from("wardrobe").remove([upload.path]);
    return { error: "Couldn't save the item. Try again." };
  }

  revalidatePath("/wardrobe");
  // "Save & add next" opens an empty form. The changing ?n= value is what resets it.
  if (formData.get("next") === "another") redirect(`/wardrobe/new?n=${Date.now()}`);
  redirect("/wardrobe");
}

/** Saves changed details. The form sends a photo only when that changed too. */
export async function updateItem(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in again." };

  const details = readItemValues(formData);
  if ("error" in details) return details;
  const purchase = readPurchase(formData);
  if ("error" in purchase) return purchase;
  const values = { ...details, ...purchase };

  const id = String(formData.get("id"));
  const { data: current } = await supabase.from("items").select("image_path").eq("id", id).eq("user_id", auth.user.id).maybeSingle();
  if (!current) return { error: "This item no longer exists." };

  let newPath: string | null = null;
  if (formData.has("photo")) {
    const upload = await uploadPhoto(supabase, auth.user.id, formData.get("photo"));
    if ("error" in upload) return upload;
    newPath = upload.path;
  }

  const { data: updated, error } = await supabase
    .from("items")
    .update({ ...values, image_path: newPath ?? current.image_path })
    .eq("id", id)
    .select("id");
  // Row-level security doesn't report a forbidden update as an error; it just changes no rows.
  if (error || updated.length === 0) {
    console.error("Update failed:", error ? `${error.code} ${error.message}` : "no row changed, check the update policy on items");
    if (newPath) await supabase.storage.from("wardrobe").remove([newPath]);
    return { error: "Couldn't save the changes. Try again." };
  }

  // Only now is the old photo unused.
  if (newPath) await supabase.storage.from("wardrobe").remove([current.image_path]);
  revalidatePath("/wardrobe");
  redirect("/wardrobe");
}

export async function describePhoto(formData: FormData): Promise<ItemGuess | { error: string }> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in again." }; // only logged-in users may use your AI quota

  const photo = formData.get("photo");
  if (!isPhoto(photo)) {
    return { error: "Use a JPG, PNG or WebP photo under 8 MB." };
  }

  try {
    // Gemini wants the image as base64 text.
    const data = Buffer.from(await photo.arrayBuffer()).toString("base64");
    return await describeClothing({ data, mimeType: photo.type });
  } catch (err) {
    console.error("Gemini failed:", err); // shows the real reason in the terminal (never to the user)
    return { error: "The AI couldn't read this photo. Fill it in yourself, or try again." };
  }
}

type NeatResult = { data: string; mimeType: string } | { error: string } | { limit: PictureLimit };

const toBase64 = async (file: File) => ({
  data: Buffer.from(await file.arrayBuffer()).toString("base64"),
  mimeType: file.type,
});

/**
 * Has the AI redraw a photo, as long as the user has pictures left. Every call that reaches the AI costs money.
 * The optional "change" says what should be different; with a "previous" result only that is changed in it.
 */
export async function neatenPhoto(formData: FormData): Promise<NeatResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in again." };

  const photo = formData.get("photo");
  if (!isPhoto(photo)) {
    return { error: "Use a JPG, PNG or WebP photo under 8 MB." };
  }
  const category = String(formData.get("category"));
  if (!(CATEGORIES as readonly string[]).includes(category)) return { error: "Pick a category first." };
  const change = String(formData.get("change") ?? "").trim().slice(0, 200);
  const previous = formData.get("previous");
  if (previous !== null && !isPhoto(previous)) return { error: "The AI photo can't be changed. Try making a new one." };

  // Counted before the paid call, so that several requests at once can't exceed the limit.
  let pictureId: string | undefined;
  try {
    const taken = await takePicture();
    if ("limit" in taken) return taken;
    pictureId = taken.id;
    return await makeNeatPhoto(await toBase64(photo), category as Category, {
      change,
      previous: previous ? await toBase64(previous) : undefined,
    });
  } catch (err) {
    console.error("Make it neat failed:", err);
    if (pictureId) await returnPicture(pictureId);
    return { error: "Couldn't make a neat version right now. You can still save the original." };
  }
}

export async function deleteItem(formData: FormData) {
  const id = String(formData.get("id"));
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return;

  const { data: deleted, error } = await supabase
    .from("items").delete().eq("id", id).eq("user_id", auth.user.id).select("image_path");
  if (error) console.error("Delete failed:", error.code, error.message);
  // The photo goes only once its item is really gone.
  else await supabase.storage.from("wardrobe").remove(deleted.map((row) => row.image_path));
  revalidatePath("/wardrobe");
}
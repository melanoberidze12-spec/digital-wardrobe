"use server";


import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { CATEGORIES, FORMALITIES } from "@/lib/types";
import { describeClothing, type ItemGuess } from "@/lib/gemini";

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB
const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

export type FormState = { error: string } | null;

export async function addItem(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in again." };


  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category"));
  const color = String(formData.get("color") ?? "").trim();
  const formality = String(formData.get("formality"));
  const warmth = Number(formData.get("warmth"));
  const weightKg = Number(formData.get("weightKg"));
  const photo = formData.get("photo");

  if (!name || !color) return { error: "Please fill in the name and colour." };
  if (!(CATEGORIES as readonly string[]).includes(category)) return { error: "Pick a category." };
  if (!(FORMALITIES as readonly string[]).includes(formality)) return { error: "Pick a style." };
  if (![1, 2, 3].includes(warmth)) return { error: "Pick how warm it is." };
  if (!(weightKg > 0 && weightKg <= 5)) return { error: "Weight should be between 0.05 and 5 kg." };
  if (!(photo instanceof File) || photo.size === 0) return { error: "Please add a photo." };
  if (photo.size > MAX_BYTES) return { error: "The photo is too big (max 8 MB)." };
  const ext = IMAGE_TYPES[photo.type];
  if (!ext) return { error: "Use a JPG, PNG or WebP photo." };


  const path = `${auth.user.id}/${crypto.randomUUID()}.${ext}`;
  const upload = await supabase.storage.from("wardrobe").upload(path, photo, { contentType: photo.type });
  if (upload.error) return { error: "The photo didn't upload. Try again." };


  const { error } = await supabase.from("items").insert({
    name, category, color, formality, warmth, weight_kg: weightKg, image_path: path,
  });
  if (error) {
    await supabase.storage.from("wardrobe").remove([path]); 
    return { error: "Couldn't save the item. Try again." };
  }

  revalidatePath("/wardrobe"); 
  redirect("/wardrobe");
}

export async function describePhoto(formData: FormData): Promise<ItemGuess | { error: string }> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in again." }; // only logged-in users may use your AI quota

  const photo = formData.get("photo");
  if (!(photo instanceof File) || photo.size === 0 || photo.size > MAX_BYTES || !IMAGE_TYPES[photo.type]) {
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

export async function deleteItem(formData: FormData) {
  const id = String(formData.get("id"));
  const supabase = await createClient();


  const { data: item } = await supabase.from("items").select("image_path").eq("id", id).single();
  if (!item) return;

  await supabase.from("items").delete().eq("id", id);
  await supabase.storage.from("wardrobe").remove([item.image_path]);
  revalidatePath("/wardrobe");
}
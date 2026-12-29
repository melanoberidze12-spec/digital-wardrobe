import type { createClient } from "@/lib/supabase/server";
import { CATEGORIES, FORMALITIES, NO_WARMTH, type Category, type Formality, type Item } from "./types";

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB
const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Item details named like the database columns. */
export type ItemValues = {
  name: string;
  category: Category;
  color: string;
  formality: Formality;
  warmth: Item["warmth"];
  weight_kg: number;
};

/** Reads and checks the item details. The browser's own checks can be bypassed, so nothing is trusted. */
export function readItemValues(formData: FormData): ItemValues | { error: string } {
  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category")) as Category;
  const color = String(formData.get("color") ?? "").trim();
  const formality = String(formData.get("formality")) as Formality;
  // Bags and accessories have no warmth, but the column is required, so they always get 1.
  const warmth = NO_WARMTH.includes(category) ? 1 : Number(formData.get("warmth"));
  const weightKg = Number(formData.get("weightKg"));

  if (!name || !color) return { error: "Please fill in the name and colour." };
  if (!CATEGORIES.includes(category)) return { error: "Pick a category." };
  if (!FORMALITIES.includes(formality)) return { error: "Pick a style." };
  if (warmth !== 1 && warmth !== 2 && warmth !== 3) return { error: "Pick how warm it is." };
  if (!(weightKg > 0 && weightKg <= 5)) return { error: "Weight should be between 0.05 and 5 kg." };
  return { name, category, color, formality, warmth, weight_kg: weightKg };
}

/** Reads the optional brand and price. Empty fields become null. */
export function readPurchase(formData: FormData): { brand: string | null; price: number | null } | { error: string } {
  const brand = String(formData.get("brand") ?? "").trim().slice(0, 60) || null;
  const priceText = String(formData.get("price") ?? "").trim();
  const price = priceText ? Math.round(Number(priceText) * 100) / 100 : null;
  if (price !== null && !(price >= 0 && price < 1_000_000)) return { error: "Check the price. Use numbers only, like 29.95." };
  return { brand, price };
}

/** Whether a form value is a photo of a supported type and size. */
export function isPhoto(photo: FormDataEntryValue | null): photo is File {
  return photo instanceof File && photo.size > 0 && photo.size <= MAX_BYTES && photo.type in IMAGE_TYPES;
}

/** Stores a photo in the user's own folder and returns its path. */
export async function uploadPhoto(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  photo: FormDataEntryValue | null,
): Promise<{ path: string } | { error: string }> {
  if (!(photo instanceof File) || photo.size === 0) return { error: "Please add a photo." };
  if (photo.size > MAX_BYTES) return { error: "The photo is too big (max 8 MB)." };
  const ext = IMAGE_TYPES[photo.type];
  if (!ext) return { error: "Use a JPG, PNG or WebP photo." };

  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("wardrobe").upload(path, photo, { contentType: photo.type });
  if (error) {
    console.error("Upload failed:", error.message);
    return { error: "The photo didn't upload. Try again." };
  }
  return { path };
}

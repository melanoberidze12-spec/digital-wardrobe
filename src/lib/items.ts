import { createClient } from "@/lib/supabase/server";
import type { Item } from "./types";

type ItemRow = {
  id: string;
  name: string;
  category: Item["category"];
  color: string;
  warmth: Item["warmth"];
  formality: Item["formality"];
  weight_kg: number;
  image_path: string;
};

export async function getItems(): Promise<Item[]> {
  const supabase = await createClient();
    // Not logged in → no wardrobe. Don't even ask the database (it would refuse).
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return [];
  const { data: rows, error } = await supabase
    .from("items")
    .select("id, name, category, color, warmth, formality, weight_kg, image_path")
    .order("created_at", { ascending: true })
    .returns<ItemRow[]>();
  if (error) throw new Error(error.message);
  if (!rows || rows.length === 0) return [];

  const { data: links } = await supabase.storage
    .from("wardrobe")
    .createSignedUrls(rows.map((r) => r.image_path), 60 * 60);

  return rows.map((r, i) => ({
    id: r.id,
    name: r.name,
    category: r.category,
    color: r.color,
    warmth: r.warmth,
    formality: r.formality,
    weightKg: Number(r.weight_kg),
    imageUrl: links?.[i]?.signedUrl ?? "",
  }));
}
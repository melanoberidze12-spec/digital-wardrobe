import { createClient } from "@/lib/supabase/server";
import type { Item } from "./types";

export type ItemRow = {
  id: string;
  name: string;
  category: Item["category"];
  color: string;
  warmth: Item["warmth"];
  formality: Item["formality"];
  weight_kg: number;
  image_path: string;
};

const COLUMNS = "id, name, category, color, warmth, formality, weight_kg, image_path";

// Photo links expire after an hour. Pages request new ones on every load.
const LINK_SECONDS = 60 * 60;

/** Converts a database row into an item. `imageUrl` is the signed link to its photo. */
export function toItem(row: ItemRow, imageUrl: string): Item {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    color: row.color,
    warmth: row.warmth,
    formality: row.formality,
    weightKg: Number(row.weight_kg),
    imageUrl,
  };
}

/** The user's whole wardrobe, oldest first. Empty when nobody is logged in. */
export async function getItems(): Promise<Item[]> {
  const supabase = await createClient();
  // Without a login the database would refuse the query, so it isn't sent at all.
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return [];
  const { data: rows, error } = await supabase
    .from("items")
    .select(COLUMNS)
    .order("created_at", { ascending: true })
    .returns<ItemRow[]>();
  if (error) throw new Error(error.message);
  if (!rows || rows.length === 0) return [];

  const { data: links } = await supabase.storage
    .from("wardrobe")
    .createSignedUrls(rows.map((r) => r.image_path), LINK_SECONDS);

  return rows.map((row, i) => toItem(row, links?.[i]?.signedUrl ?? ""));
}

/** One item, or null when it doesn't exist or belongs to someone else. */
export async function getItem(id: string): Promise<Item | null> {
  const supabase = await createClient();
  const { data: rows, error } = await supabase.from("items").select(COLUMNS).eq("id", id).returns<ItemRow[]>();
  if (error) throw new Error(error.message);
  const row = rows[0];
  if (!row) return null;

  const { data: links } = await supabase.storage.from("wardrobe").createSignedUrls([row.image_path], LINK_SECONDS);
  return toItem(row, links?.[0]?.signedUrl ?? "");
}

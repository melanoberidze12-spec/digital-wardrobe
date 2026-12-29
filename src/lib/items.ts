import { createClient } from "@/lib/supabase/server";
import { photoUrl } from "./photos";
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

/** What only wardrobe items have; pieces seen in a shop lack these. */
type OwnedRow = ItemRow & { user_id: string; brand: string | null; price: number | null };

const COLUMNS = "id, name, category, color, warmth, formality, weight_kg, image_path, user_id, brand, price";

/** Converts a database row into an item. */
export function toItem(row: ItemRow): Item {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    color: row.color,
    warmth: row.warmth,
    formality: row.formality,
    weightKg: Number(row.weight_kg),
    imageUrl: photoUrl(row.image_path),
    brand: null,
    price: null,
  };
}

/** Loads clothes, oldest first: those of one owner, or everything the user may see. */
async function loadItems(owner: "me" | "everyone" | { userId: string }): Promise<Item[]> {
  const supabase = await createClient();
  // Without a login the database would refuse the query, so it isn't sent at all.
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return [];

  let query = supabase.from("items").select(COLUMNS).order("created_at", { ascending: true });
  // The database also returns clothes shared by friends, so the owner is always filtered here.
  if (owner !== "everyone") query = query.eq("user_id", owner === "me" ? auth.claims.sub : owner.userId);
  const { data: rows, error } = await query.returns<OwnedRow[]>();
  if (error) throw new Error(error.message);

  return rows.map((row) => ({
    ...toItem(row),
    brand: row.brand,
    price: row.price !== null && row.user_id === auth.claims.sub ? Number(row.price) : null,
  }));
}

/** The user's whole wardrobe, oldest first. Empty when nobody is logged in. */
export async function getItems(): Promise<Item[]> {
  return loadItems("me");
}

/** The clothes a friend shares with the user. Empty when they share nothing. */
export async function getFriendItems(friendId: string): Promise<Item[]> {
  return loadItems({ userId: friendId });
}

/** The user's clothes and all clothes shared with them, for outfits that combine both. */
export async function getVisibleItems(): Promise<Item[]> {
  return loadItems("everyone");
}

/** One of the user's own items, or null when it doesn't exist or belongs to someone else. */
export async function getItem(id: string): Promise<Item | null> {
  return (await getItems()).find((item) => item.id === id) ?? null;
}

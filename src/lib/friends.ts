import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

/** Someone the user's wardrobe is shared with. They may not have logged in yet. */
export type Viewer = { id: string; email: string };
/** Someone who shares their wardrobe with the user. */
export type Friend = { shareId: string; userId: string; name: string; email: string };
export type Suggestion = { id: string; from: string; pieceIds: string[] };

type ShareRow = { id: string; owner_id: string; owner_name: string; owner_email: string; viewer_email: string };

/**
 * Everyone the user shares with and everyone who shares with them. Returns null when the lists
 * can't be loaded. Cached per request, because pages need both directions.
 */
export const getShares = cache(async (): Promise<{ viewers: Viewer[]; friends: Friend[] } | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return null;
  const { data, error } = await supabase
    .from("wardrobe_shares")
    .select("id, owner_id, owner_name, owner_email, viewer_email")
    .order("created_at")
    .returns<ShareRow[]>();
  if (error) {
    console.error("Loading shares failed:", error.code, error.message);
    return null;
  }
  const isMine = (row: ShareRow) => row.owner_id === auth.claims.sub;
  return {
    viewers: data.filter(isMine).map((row) => ({ id: row.id, email: row.viewer_email })),
    friends: data.filter((row) => !isMine(row)).map((row) => ({
      shareId: row.id,
      userId: row.owner_id,
      name: row.owner_name || row.owner_email,
      email: row.owner_email,
    })),
  };
});

/** IDs of the user's own clothes that friends can't see. */
export async function getHiddenIds(): Promise<Set<string>> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return new Set();
  const { data, error } = await supabase
    .from("items").select("id").eq("shared", false).eq("user_id", auth.claims.sub);
  if (error) throw new Error(error.message);
  return new Set(data.map((row) => String(row.id)));
}

/** Outfits friends made for the user, newest first. Empty when they can't be loaded. */
export async function getSuggestions(): Promise<Suggestion[]> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) return [];
  const { data, error } = await supabase
    .from("outfit_suggestions")
    .select("id, from_name, from_email, item_ids")
    .eq("to_user", auth.claims.sub)
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Loading suggestions failed:", error.code, error.message);
    return [];
  }
  return data.map((row) => ({ id: row.id, from: row.from_name || row.from_email, pieceIds: row.item_ids }));
}

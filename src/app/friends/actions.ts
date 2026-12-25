"use server";

import { revalidatePath } from "next/cache";
import { getHiddenIds, getShares } from "@/lib/friends";
import { getItems } from "@/lib/items";
import { MAX_PIECES, isPieceList } from "@/lib/outfit";
import { getFirstName } from "@/lib/profile";
import { createClient } from "@/lib/supabase/server";

export type ShareState = { error: string } | { shared: string } | null;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UNIQUE_VIOLATION = "23505";

/**
 * Shares the wardrobe with one email address. Whether that address has an account is not revealed,
 * since anyone could use that to find out who is registered.
 */
export async function shareWardrobe(_prev: ShareState, formData: FormData): Promise<ShareState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.length > 254) return { error: "Enter your friend's email address." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in again." };
  if (auth.user.email?.toLowerCase() === email) return { error: "That's your own email address." };

  const { error } = await supabase
    .from("wardrobe_shares")
    .insert({ viewer_email: email, owner_name: (await getFirstName()).slice(0, 40) });
  if (error?.code === UNIQUE_VIOLATION) return { error: "You already share your wardrobe with this person." };
  if (error) {
    console.error("Sharing the wardrobe failed:", error.code, error.message);
    return { error: "Couldn't share your wardrobe. Try again." };
  }
  revalidatePath("/friends");
  return { shared: email };
}

/** Ends a share. Works for both sides: the owner stops sharing, or the viewer leaves. */
export async function endShare(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("wardrobe_shares").delete().eq("id", String(formData.get("id")));
  if (error) console.error("Ending a share failed:", error.code, error.message);
  revalidatePath("/friends");
}

/** Shows or hides one of the user's own pieces for friends. Returns whether it was saved. */
export async function setPieceShared(id: string, shared: boolean): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("items").update({ shared }).eq("id", id).select("id");
  if (error || data.length === 0) {
    console.error("Changing a piece's visibility failed:", error ? `${error.code} ${error.message}` : "no row changed");
    return false;
  }
  return true;
}

/** Sends an outfit to a friend, who can keep or remove it. */
export async function sendOutfit(friendId: string, pieceIds: string[]): Promise<{ error: string } | null> {
  if (!isPieceList(pieceIds)) return { error: `Pick between 1 and ${MAX_PIECES} pieces.` };

  const [shares, items, hiddenIds, firstName] = await Promise.all([
    getShares(), getItems(), getHiddenIds(), getFirstName(),
  ]);
  const friend = shares?.friends.find(({ userId }) => userId === friendId);
  if (!shares || !friend) return { error: "This wardrobe is no longer shared with you." };

  // A friend can't see pieces that aren't shared with them, so the outfit would arrive incomplete.
  const ownPieces = items.filter((item) => pieceIds.includes(item.id));
  if (ownPieces.length > 0 && !shares.viewers.some(({ email }) => email === friend.email)) {
    return { error: `${friend.name} can't see your clothes yet. Share your wardrobe with them first, or use only theirs.` };
  }
  const hidden = ownPieces.filter((item) => hiddenIds.has(item.id));
  if (hidden.length > 0) return { error: `You hide this from friends: ${hidden.map((item) => item.name).join(", ")}.` };

  const supabase = await createClient();
  const { error } = await supabase
    .from("outfit_suggestions")
    .insert({ to_user: friendId, from_name: firstName.slice(0, 40), item_ids: pieceIds });
  if (error) {
    console.error("Sending an outfit failed:", error.code, error.message);
    return { error: "Couldn't send the outfit. Try again." };
  }
  return null;
}

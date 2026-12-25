import { createClient } from "@/lib/supabase/server";

/** Why no AI picture can be made: the user's own are used up, or the app reached its monthly maximum. */
export type PictureLimit = "used_up" | "app_limit";

/** How many AI pictures the user can still make: null means unlimited, undefined that it couldn't be loaded. */
export async function getPicturesLeft(): Promise<number | null | undefined> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("ai_pictures_left");
  if (error) {
    console.error("Loading the AI picture count failed:", error.code, error.message);
    return undefined;
  }
  return data;
}

/**
 * Uses up one AI picture and returns its id, or the limit that was reached.
 * Throws when the count can't be checked: without it, nothing would stop the costs.
 */
export async function takePicture(): Promise<{ id: string } | { limit: PictureLimit }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("take_ai_picture");
  if (error) throw new Error(`Checking the AI picture limit failed: ${error.code} ${error.message}`);
  return data.status === "ok" ? { id: data.id } : { limit: data.status };
}

/** Gives a picture back that the AI couldn't make. */
export async function returnPicture(id: string): Promise<void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("return_ai_picture", { picture_id: id });
  if (error) console.error("Returning an AI picture failed:", error.code, error.message);
}

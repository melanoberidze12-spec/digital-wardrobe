import sharp from "sharp";
import { createClient } from "@/lib/supabase/server";

// Sharp enough for the largest piece in an outfit on a phone screen, at a fraction of the file size.
const SMALL_SIDE = 720;

// A stored photo never changes: replacing one saves it under a new name. "private" keeps it out
// of shared caches, because the next person asking may not be allowed to see it.
const CACHE = "private, max-age=2592000, immutable";

// Anything else could run as a page of this app, since users choose what they store.
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * Serves a photo from the private storage as /photos/<full|small>/<path>.
 * The storage is asked with the visitor's own login, so its policies decide who sees what.
 */
export async function GET(_request: Request, { params }: RouteContext<"/photos/[size]/[...path]">) {
  const { size, path } = await params;
  // Names like ".." could otherwise lead to other addresses of the storage service.
  const isValid = (size === "full" || size === "small") && path.every((part) => /^[\w-][\w.-]*$/.test(part));
  if (!isValid) return notFound();

  const supabase = await createClient();
  const { data: photo, error } = await supabase.storage.from("wardrobe").download(path.join("/"));
  if (error || !PHOTO_TYPES.includes(photo.type)) return notFound();

  if (size === "small") {
    try {
      const small = await sharp(await photo.arrayBuffer())
        .rotate() // applies the direction stored in the file, which the new file no longer has
        .resize({ width: SMALL_SIDE, height: SMALL_SIDE, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 82 })
        .toBuffer();
      return photoResponse(new Uint8Array(small), "image/webp");
    } catch (err) {
      console.error("Shrinking a photo failed, sending it at full size:", err);
    }
  }
  // Streamed, because the host limits the size of responses that are sent in one piece.
  return photoResponse(photo.stream(), photo.type);
}

function photoResponse(body: BodyInit, type: string) {
  return new Response(body, {
    headers: { "Content-Type": type, "Cache-Control": CACHE, "X-Content-Type-Options": "nosniff" },
  });
}

function notFound() {
  return new Response("Photo not found", { status: 404, headers: { "Cache-Control": "no-store" } });
}

const PHOTOS_PATH = "/photos";

/**
 * The address of a stored photo at full size. It never changes, so browsers can keep the photo,
 * and it only works for people who may see it (see app/photos).
 */
export function photoUrl(path: string): string {
  return `${PHOTOS_PATH}/full/${path}`;
}

/**
 * The address of the small version of a photo, for lists and outfits. Links that don't point to
 * a stored photo, such as previews of a photo that was just taken, are returned unchanged.
 */
export function smallPhoto(imageUrl: string): string {
  const full = `${PHOTOS_PATH}/full/`;
  return imageUrl.startsWith(full) ? `${PHOTOS_PATH}/small/${imageUrl.slice(full.length)}` : imageUrl;
}

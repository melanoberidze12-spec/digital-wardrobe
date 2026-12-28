import type { Category, Item } from "./types";

// An outfit is an ordered list of item IDs. Where a piece is drawn follows from its category,
// so every input method (swipe, tap, drag) can share the functions below.

export type ItemsById = ReadonlyMap<string, Item>;

/** How many pieces of a category an outfit can hold. Categories not listed here hold one. */
const SLOT_CAPACITY: Partial<Record<Category, number>> = { accessory: 3 };

/** Categories that replace each other: a dress takes the place of a top and a bottom. */
const CONFLICTS: Partial<Record<Category, readonly Category[]>> = {
  dress: ["top", "bottom"],
  top: ["dress"],
  bottom: ["dress"],
};

export function slotCapacity(category: Category): number {
  return SLOT_CAPACITY[category] ?? 1;
}

/** Returns the outfit's pieces of one category, in outfit order. */
export function piecesIn(pieceIds: readonly string[], category: Category, itemsById: ItemsById): Item[] {
  return pieceIds
    .map((id) => itemsById.get(id))
    .filter((item): item is Item => item?.category === category);
}

/**
 * Adds an item and returns the new outfit. Conflicting pieces are removed, and when the
 * item's slot is full the oldest piece in it makes room.
 */
export function addPiece(pieceIds: readonly string[], item: Item, itemsById: ItemsById): string[] {
  if (pieceIds.includes(item.id)) return [...pieceIds];

  const conflicts = CONFLICTS[item.category] ?? [];
  const sameSlot = piecesIn(pieceIds, item.category, itemsById);
  const overflow = Math.max(0, sameSlot.length + 1 - slotCapacity(item.category));
  const displaced = new Set(sameSlot.slice(0, overflow).map((piece) => piece.id));

  const kept = pieceIds.filter((id) => {
    const category = itemsById.get(id)?.category;
    return !displaced.has(id) && !(category && conflicts.includes(category));
  });
  return [...kept, item.id];
}

/** Returns the items that can be worn together with a piece: nothing that would take its place. */
export function wearableWith(piece: Item, items: readonly Item[]): Item[] {
  const conflicts = CONFLICTS[piece.category] ?? [];
  return items.filter(
    ({ category }) =>
      !conflicts.includes(category) && (category !== piece.category || slotCapacity(category) > 1),
  );
}

/** Replaces one piece in place, so the order of the outfit stays stable while swiping. */
export function swapPiece(pieceIds: readonly string[], currentId: string, nextId: string): string[] {
  if (pieceIds.includes(nextId)) return [...pieceIds];
  return pieceIds.map((id) => (id === currentId ? nextId : id));
}

export function removePiece(pieceIds: readonly string[], id: string): string[] {
  return pieceIds.filter((pieceId) => pieceId !== id);
}

/** Upper limit per outfit, checked before saving. Generous: a full outfit has about nine pieces. */
export const MAX_PIECES = 15;

export const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Checks a piece list received from the browser: 1 to MAX_PIECES distinct item IDs. */
export function isPieceList(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length >= 1 &&
    value.length <= MAX_PIECES &&
    new Set(value).size === value.length &&
    value.every((id) => typeof id === "string" && UUID_PATTERN.test(id))
  );
}

/** Whether at least one complete outfit can be made: a top and a bottom, or a dress. */
export function canMakeOutfit(items: Item[]): boolean {
  const has = (category: Category) => items.some((item) => item.category === category);
  return has("dress") || (has("top") && has("bottom"));
}

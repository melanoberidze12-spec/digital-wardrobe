import type { Item } from "./types";

/**
 * Builds the packing list for a set of outfits. A piece worn in several outfits is packed once.
 * Kept free of server code, so the list can be recalculated in the browser while outfits are edited.
 */
export function packFor(outfits: readonly (readonly Item[])[]): { items: Item[]; totalKg: number } {
  const items = [...new Map(outfits.flat().map((item) => [item.id, item])).values()];
  const totalKg = Math.round(items.reduce((sum, item) => sum + item.weightKg, 0) * 100) / 100;
  return { items, totalKg };
}

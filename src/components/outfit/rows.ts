import type { Category } from "@/lib/types";

export type OutfitRow = {
  category: Category;
  label: string;
  /** Height and overlap on the canvas and in the full-size view. */
  rowClass: string;
  /** The same row in small previews. */
  previewClass: string;
  /** Alignment of the photo within its row. */
  alignClass: string;
};

// Rows from head to toe, as the clothes would be laid out on a bed. The top is pushed down
// and the bottom pulled up underneath it, so the two meet at the waist.
export const OUTFIT_ROWS: OutfitRow[] = [
  { category: "scarf", label: "Hijab / scarf", rowClass: "col-span-2 mb-2 h-40", previewClass: "col-span-2 mb-1 h-16", alignClass: "object-center" },
  { category: "outerwear", label: "Outerwear", rowClass: "col-span-2 mb-2 h-60 sm:h-72", previewClass: "col-span-2 mb-1 h-28", alignClass: "object-center" },
  { category: "top", label: "Top", rowClass: "col-span-2 z-10 h-60 sm:h-72", previewClass: "col-span-2 z-10 h-28", alignClass: "object-bottom" },
  { category: "dress", label: "Dress", rowClass: "col-span-2 h-[28rem] sm:h-[32rem]", previewClass: "col-span-2 h-56", alignClass: "object-center" },
  { category: "bottom", label: "Bottom", rowClass: "col-span-2 -mt-5 h-72 sm:h-80", previewClass: "col-span-2 -mt-2 h-36", alignClass: "object-top" },
  { category: "shoes", label: "Shoes", rowClass: "col-span-2 mt-2 h-32 sm:h-36", previewClass: "col-span-2 mt-1 h-14", alignClass: "object-center" },
  // Small pieces share a line, two next to each other.
  { category: "bag", label: "Bag", rowClass: "mt-4 h-32 sm:h-36", previewClass: "mt-1 h-14", alignClass: "object-center" },
  { category: "accessory", label: "Accessory", rowClass: "mt-4 h-32 sm:h-36", previewClass: "mt-1 h-14", alignClass: "object-center" },
];

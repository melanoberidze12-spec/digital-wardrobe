

export const CATEGORIES = ["top", "bottom", "outerwear", "dress", "scarf", "shoes", "bag", "accessory"] as const;

// For these, "how warm is it?" doesn't make sense, so the form hides the question.
export const NO_WARMTH: readonly string[] = ["bag", "accessory"];
export const FORMALITIES = ["casual", "smart", "dressy"] as const;

export type Category = (typeof CATEGORIES)[number];

/** Display name of a category. The stored value stays "scarf", so existing rows remain valid. */
export function categoryLabel(category: Category): string {
  return category === "scarf" ? "hijab / scarf" : category;
}

const PLURALS: Record<Category, string> = {
  top: "Tops", bottom: "Bottoms", outerwear: "Outerwear", dress: "Dresses", scarf: "Hijabs & scarves",
  shoes: "Shoes", bag: "Bags", accessory: "Accessories",
};

/** Name of a whole category, as used for filters. */
export function categoryPlural(category: Category): string {
  return PLURALS[category];
}

export type Formality = (typeof FORMALITIES)[number];

export type Item = {
  id: string;
  name: string;
  category: Category;
  color: string;
  warmth: 1 | 2 | 3;     
  formality: Formality;
  weightKg: number;      
  imageUrl: string;      
  brand: string | null;
  /** What the owner paid. Always null for clothes of friends. */
  price: number | null;
};

export type DayWeather = {
  date: string;          // "2026-12-30"
  min: number;           // °C
  max: number;           // °C
  rainChance: number;    // %
  estimated: boolean;    // true = too far ahead, so i use last year's weather
};

/** Longest trip that can be planned: one outfit per day has to fit into a single model answer. */
export const MAX_TRIP_DAYS = 21;

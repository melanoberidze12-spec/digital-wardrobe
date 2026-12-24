

export const CATEGORIES = ["top", "bottom", "outerwear", "dress", "scarf", "shoes", "bag", "accessory"] as const;

// For these, "how warm is it?" doesn't make sense, so the form hides the question.
export const NO_WARMTH: readonly string[] = ["bag", "accessory"];
export const FORMALITIES = ["casual", "smart", "dressy"] as const;

export type Category = (typeof CATEGORIES)[number];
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
};

export type DayWeather = {
  date: string;          // "2026-12-30"
  min: number;           // °C
  max: number;           // °C
  rainChance: number;    // %
  estimated: boolean;    // true = too far ahead, so i use last year's weather
};
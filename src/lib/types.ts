// The shape of our data. Every other file imports these types,
// so TypeScript can warn us if we use an item or a trip the wrong way.

export type Category = "top" | "bottom" | "outerwear" | "dress" | "scarf" | "shoes" | "accessory";
export type Formality = "casual" | "smart" | "dressy";

export type Item = {
  id: string;
  name: string;
  category: Category;
  color: string;
  warmth: 1 | 2 | 3;     // 1 = light, 2 = medium, 3 = warm
  formality: Formality;
  weightKg: number;      // rough weight, used for the luggage limit
  image: string;         // path inside /public, e.g. "/wardrobe/skirt.jpg"
};

export type DayWeather = {
  date: string;          // "2026-12-30"
  min: number;           // °C
  max: number;           // °C
  rainChance: number;    // %
  estimated: boolean;    // true = too far ahead, so we use last year's weather
};
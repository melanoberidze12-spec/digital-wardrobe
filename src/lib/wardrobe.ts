import type { Item } from "./types";

// Phase 1: the wardrobe is a simple list in code.
// In Phase 2 it moves into the Supabase database, and you add items from the app.
export const wardrobe: Item[] = [
  {
    id: "skirt-brown-satin",
    name: "Brown satin skirt with lace hem",
    category: "bottom",
    color: "chocolate brown",
    warmth: 1,
    formality: "dressy",
    weightKg: 0.3,
    image: "/wardrobe/skirt.jpeg",
  },
  {
    id: "shirt-light-blue",
    name: "Light blue fitted shirt",
    category: "top",
    color: "light blue",
    warmth: 1,
    formality: "smart",
    weightKg: 0.2,
    image: "/wardrobe/shirt.jpeg",
  },
  {
    id: "jacket-brown-lace",
    name: "Brown lace-panel jacket",
    category: "outerwear",
    color: "chocolate brown",
    warmth: 2,
    formality: "dressy",
    weightKg: 0.6,
    image: "/wardrobe/jacket.jpeg",
  },
];
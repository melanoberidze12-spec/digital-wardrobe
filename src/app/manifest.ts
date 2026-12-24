import type { MetadataRoute } from "next";
import { APP_NAME } from "@/lib/brand";

// The "web app manifest": tells the phone this website can be installed like an app.
// Next.js serves it at /manifest.webmanifest and links it in <head> automatically.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: "Wardrobe",          // the name under the home-screen icon
    description: "Plan trip outfits from the clothes you already own.",
    start_url: "/wardrobe",          // which page opens when you tap the icon
    display: "standalone",           // full screen, no browser address bar
    background_color: "#fafaf9",
    theme_color: "#1c1917",
    icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png" }],
  };
}
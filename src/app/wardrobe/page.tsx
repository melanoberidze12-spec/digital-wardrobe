import type { Metadata } from "next";
import Link from "next/link";
import { getItems } from "@/lib/items";
import WardrobeGrid from "./WardrobeGrid";

export const metadata: Metadata = { title: "My wardrobe" };

export default async function WardrobePage() {
  const items = await getItems();

  return (
    <section>
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">My wardrobe</h1>
          <p className="mt-1 text-stone-500">{items.length} {items.length === 1 ? "item" : "items"}</p>
        </div>
        <Link href="/wardrobe/new" className="rounded-xl bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700">
          + Add item
        </Link>
      </div>

      {items.length === 0 ? (
        <p className="mt-10 rounded-2xl bg-white p-8 text-center text-stone-500 ring-1 ring-stone-200">
          Your wardrobe is empty. Add your first piece of clothing.
        </p>
      ) : (
        <WardrobeGrid items={items} />
      )}
    </section>
  );
}
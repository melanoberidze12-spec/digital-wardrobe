import type { Metadata } from "next";
import Link from "next/link";
import ItemCard from "@/components/ItemCard";
import { getItems } from "@/lib/items";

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
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
          {items.map((item) => <ItemCard key={item.id} item={item} />)}
        </div>
      )}
    </section>
  );
}
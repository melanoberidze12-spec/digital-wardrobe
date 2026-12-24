import type { Metadata } from "next";
import Link from "next/link";
import { getItems } from "@/lib/items";
import OutfitBuilder from "./OutfitBuilder";

export const metadata: Metadata = { title: "New outfit" };

export default async function NewOutfitPage() {
  const items = await getItems();

  return (
    <section>
      <h1 className="text-2xl font-bold">Build an outfit</h1>
      {items.length === 0 ? (
        <div className="mt-6 rounded-2xl bg-white p-8 text-center ring-1 ring-stone-200">
          <p className="text-stone-500">Your wardrobe is empty, so there is nothing to combine yet.</p>
          <Link
            href="/wardrobe/new"
            className="mt-4 inline-block rounded-xl bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700"
          >
            Add your first piece
          </Link>
        </div>
      ) : (
        <>
          <p className="mt-1 mb-4 text-stone-500">Swipe to try pieces together, or tap + to add more.</p>
          <OutfitBuilder items={items} />
        </>
      )}
    </section>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import FlatLay from "@/components/outfit/FlatLay";
import ShareOutfit from "@/components/outfit/ShareOutfit";
import { getItems } from "@/lib/items";
import { getOutfits } from "@/lib/outfits";
import { getFirstName } from "@/lib/profile";
import { deleteOutfit } from "./actions";

export const metadata: Metadata = { title: "Outfits" };

export default async function OutfitsPage() {
  const [outfits, items, firstName] = await Promise.all([getOutfits(), getItems(), getFirstName()]);
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const withPieces = outfits.map(({ id, pieceIds }) => ({
    id,
    pieces: pieceIds.flatMap((pieceId) => itemsById.get(pieceId) ?? []),
  }));

  return (
    <section>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">My outfits</h1>
        <Link href="/outfits/new" className="rounded-xl bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700">
          + New outfit
        </Link>
      </div>

      {outfits.length === 0 ? (
        <p className="py-20 text-center text-stone-500">
          No saved outfits yet. Put your first one together with “New outfit”.
        </p>
      ) : (
        <div className="mt-10 grid grid-cols-2 items-end gap-x-6 gap-y-12 sm:grid-cols-3">
          {withPieces.map((outfit) => (
            <div key={outfit.id}>
              <FlatLay size="preview" pieces={outfit.pieces} />
              <div className="mt-2 flex justify-center">
                <ShareOutfit pieces={outfit.pieces} firstName={firstName} className="px-3 py-2 text-sm font-medium text-stone-700 hover:text-stone-900" />
                <form action={deleteOutfit}>
                  <input type="hidden" name="id" value={outfit.id} />
                  <button className="px-3 py-2 text-sm text-stone-400 hover:text-red-700">Delete</button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import DeleteButton from "@/components/DeleteButton";
import { KeepIcon, iconButton } from "@/components/icons";
import FlatLay from "@/components/outfit/FlatLay";
import ShareOutfit from "@/components/outfit/ShareOutfit";
import { getSuggestions } from "@/lib/friends";
import { getVisibleItems } from "@/lib/items";
import { getOutfits } from "@/lib/outfits";
import { getFirstName } from "@/lib/profile";
import { deleteOutfit, deleteSuggestion, keepSuggestion } from "./actions";

export const metadata: Metadata = { title: "Outfits" };

export default async function OutfitsPage() {
  const [outfits, suggestions, items, firstName] = await Promise.all([
    getOutfits(), getSuggestions(), getVisibleItems(), getFirstName(),
  ]);
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const piecesOf = (pieceIds: string[]) => pieceIds.flatMap((id) => itemsById.get(id) ?? []);
  // A friend's clothes drop out when they stop sharing them, which can leave an outfit empty.
  const withPieces = outfits.map(({ id, pieceIds }) => ({ id, pieces: piecesOf(pieceIds) })).filter(({ pieces }) => pieces.length > 0);

  return (
    <section>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">My outfits</h1>
        <Link href="/outfits/new" className="rounded-xl bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700">
          + New outfit
        </Link>
      </div>

      {suggestions.length > 0 && (
        <div className="mt-8 rounded-3xl bg-white px-4 py-6">
          <h2 className="text-lg font-semibold">From friends</h2>
          <div className="mt-6 grid grid-cols-2 items-end gap-x-6 gap-y-10 sm:grid-cols-3">
            {suggestions.map(({ id, from, pieceIds }) => {
              const pieces = piecesOf(pieceIds);
              return (
                <div key={id}>
                  {pieces.length > 0 ? (
                    <FlatLay size="preview" pieces={pieces} />
                  ) : (
                    <p className="py-8 text-center text-sm text-stone-500">These clothes are no longer available.</p>
                  )}
                  <p className="mt-3 text-center text-sm text-stone-600 [overflow-wrap:anywhere]">Made by {from}</p>
                  <div className="mt-2 flex justify-center gap-2">
                    {pieces.length > 0 && (
                      <form action={keepSuggestion}>
                        <input type="hidden" name="id" value={id} />
                        <button aria-label="Keep this outfit" title="Keep" className={iconButton.keep}><KeepIcon /></button>
                      </form>
                    )}
                    <DeleteButton action={deleteSuggestion} id={id} label="Remove this outfit" question={`Remove this outfit from ${from}?`} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {withPieces.length === 0 ? (
        <p className="py-20 text-center text-stone-500">
          No saved outfits yet. Put your first one together with “New outfit”.
        </p>
      ) : (
        <div className="mt-10 grid grid-cols-2 items-end gap-x-6 gap-y-12 sm:grid-cols-3">
          {withPieces.map((outfit) => (
            <div key={outfit.id}>
              <FlatLay size="preview" pieces={outfit.pieces} />
              <div className="mt-3 flex justify-center gap-2">
                <ShareOutfit pieces={outfit.pieces} firstName={firstName} />
                <DeleteButton action={deleteOutfit} id={outfit.id} label="Delete outfit" question="Delete this outfit?" />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

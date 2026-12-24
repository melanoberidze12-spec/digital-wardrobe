import FlatLay from "@/components/outfit/FlatLay";
import type { FindOutfit } from "@/lib/stylist";
import type { Item } from "@/lib/types";

type VerdictProps = {
  find: Item;
  outfits: FindOutfit[];
  reason: string;
  wardrobe: Item[];
};

/** The answer for one piece: whether it fits the wardrobe, and the outfits it makes possible. */
export default function Verdict({ find, outfits, reason, wardrobe }: VerdictProps) {
  const itemsById = new Map(wardrobe.map((item) => [item.id, item]));
  // An outfit no longer works once one of its pieces has been deleted from the wardrobe.
  const available = outfits.filter((outfit) => outfit.pieceIds.every((id) => itemsById.has(id)));
  const fits = available.length > 0;

  // Kept without an answer, because the check failed at the time.
  if (outfits.length === 0 && !reason) {
    return <p className="rounded-2xl bg-stone-100 px-4 py-3 text-stone-600">This piece hasn&apos;t been checked.</p>;
  }

  return (
    <div>
      <div className={`rounded-2xl px-4 py-3 ${fits ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-900"}`}>
        <p className="text-lg font-semibold">{fits ? "Goes with your wardrobe" : "Leave it"}</p>
        <p className="mt-1 text-sm">
          {fits || outfits.length === 0 ? reason : "The clothes it went with are no longer in your wardrobe."}
        </p>
      </div>

      {fits && (
        <div className="mt-8 grid grid-cols-2 items-end gap-x-6 gap-y-10 sm:grid-cols-3">
          {available.map((outfit) => (
            <figure key={outfit.pieceIds.join()}>
              <FlatLay size="preview" pieces={[find, ...outfit.pieceIds.flatMap((id) => itemsById.get(id) ?? [])]} />
              <figcaption className="mt-3 text-center text-sm">
                <span className="font-medium">{outfit.title}</span>
                <span className="mt-0.5 block text-stone-500">{outfit.note}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}

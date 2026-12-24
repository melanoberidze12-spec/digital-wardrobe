"use client";

import { useMemo, useState } from "react";
import OutfitCanvas from "@/components/outfit/OutfitCanvas";
import { wearableWith } from "@/lib/outfit";
import type { FindOutfit } from "@/lib/stylist";
import type { Item } from "@/lib/types";
import Verdict from "./Verdict";

type FindResultProps = {
  find: Item;
  outfits: FindOutfit[];
  reason: string;
  wardrobe: Item[];
};

/**
 * One piece from a shop: the suggested outfits, or a canvas to combine it with the wardrobe by hand.
 * Outfits tried here are temporary and never saved.
 */
export default function FindResult({ find, outfits, reason, wardrobe }: FindResultProps) {
  // Without an answer there is nothing to read, so it opens on the canvas.
  const [chosenView, setChosenView] = useState<"suggestions" | "canvas" | null>(null);
  const view = chosenView ?? (reason || outfits.length > 0 ? "suggestions" : "canvas");
  const [pieceIds, setPieceIds] = useState<string[]>([find.id]);
  const canvasItems = useMemo(() => [find, ...wearableWith(find, wardrobe)], [find, wardrobe]);
  // Correcting the category can rule out pieces that were already chosen.
  const wornIds = pieceIds.filter((id) => canvasItems.some((item) => item.id === id));

  return (
    <div>
      <div role="group" aria-label="View" className="mb-5 grid grid-cols-2 rounded-full bg-stone-200/60 p-1 text-sm">
        {(["suggestions", "canvas"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={view === option}
            onClick={() => setChosenView(option)}
            className={`rounded-full px-4 py-2 transition-colors ${
              view === option ? "bg-white font-medium shadow-sm" : "text-stone-600"
            }`}
          >
            {option === "suggestions" ? "Suggestions" : "Try it myself"}
          </button>
        ))}
      </div>

      {view === "suggestions" ? (
        <Verdict find={find} outfits={outfits} reason={reason} wardrobe={wardrobe} />
      ) : (
        <OutfitCanvas
          key={find.category} // the canvas picks "top + bottom" or "dress" only when it opens
          items={canvasItems}
          pieceIds={wornIds}
          onChange={setPieceIds}
          fixedId={find.id}
        />
      )}
    </div>
  );
}

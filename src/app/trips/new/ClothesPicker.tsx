"use client";

import { useState } from "react";
import Image from "next/image";
import CategoryChips from "@/components/CategoryChips";
import Sheet from "@/components/Sheet";
import { CheckIcon } from "@/components/icons";
import { smallPhoto } from "@/lib/photos";
import { canMakeOutfit } from "@/lib/outfit";
import { categoryPlural, type Category, type Item } from "@/lib/types";

type ClothesPickerProps = {
  items: Item[];
  /** IDs of the picked pieces. Empty means the whole wardrobe. */
  picked: ReadonlySet<string>;
  onChange: (picked: ReadonlySet<string>) => void;
  onClose: () => void;
};

/** Panel for picking the clothes a trip is planned from. Every tap counts at once, so closing it loses nothing. */
export default function ClothesPicker({ items, picked, onChange, onClose }: ClothesPickerProps) {
  const [category, setCategory] = useState<Category | null>(null);
  const shown = category ? items.filter((item) => item.category === category) : items;
  const enough = picked.size === 0 || canMakeOutfit(items.filter((item) => picked.has(item.id)));
  const allShownPicked = shown.length > 0 && shown.every((item) => picked.has(item.id));

  function set(pieces: Item[], isPicked: boolean) {
    const next = new Set(picked);
    for (const { id } of pieces) {
      if (isPicked) next.add(id);
      else next.delete(id);
    }
    onChange(next);
  }

  return (
    <Sheet title="Clothes for this trip" onClose={onClose}>
      <CategoryChips selected={category} onSelect={setCategory} />
      <div className="mt-2 flex items-center justify-between gap-4 text-sm text-stone-600">
        <p aria-live="polite">
          {picked.size === 0 ? "Tap the pieces you want to take." : `${picked.size} of ${items.length} picked`}
          {!enough && <span className="block text-red-700">Pick at least a top and a bottom, or a dress.</span>}
        </p>
        {shown.length > 0 && (
          <button type="button" onClick={() => set(shown, !allShownPicked)} className="shrink-0 py-2 underline underline-offset-4">
            {allShownPicked ? "Unselect all" : "Select all"}
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="py-16 text-center text-stone-500">{category && `No ${categoryPlural(category).toLowerCase()} yet.`}</p>
      ) : (
        <div className="mt-3 grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-5">
          {shown.map((item) => {
            const isPicked = picked.has(item.id);
            return (
              <button key={item.id} type="button" aria-pressed={isPicked} aria-label={item.name} onClick={() => set([item], !isPicked)}
                className="relative aspect-[3/4]">
                {/* Nothing is faded before the first pick, when the whole wardrobe still counts. */}
                <span className={`absolute inset-0 transition-opacity ${isPicked || picked.size === 0 ? "" : "opacity-35"}`}>
                  {item.imageUrl && <Image src={smallPhoto(item.imageUrl)} alt="" fill unoptimized className="object-contain" />}
                </span>
                {isPicked && (
                  <span className="absolute right-0 bottom-0 rounded-full bg-stone-900 p-1 text-white"><CheckIcon /></span>
                )}
              </button>
            );
          })}
        </div>
      )}

      <div className="sticky bottom-0 -mx-5 mt-6 bg-stone-50/95 px-5 py-3">
        <button type="button" onClick={onClose} className="w-full rounded-xl bg-stone-900 px-5 py-2.5 font-medium text-white hover:bg-stone-700">
          {picked.size === 0 ? "Use my whole wardrobe" : `Use ${picked.size} ${picked.size === 1 ? "piece" : "pieces"}`}
        </button>
      </div>
    </Sheet>
  );
}

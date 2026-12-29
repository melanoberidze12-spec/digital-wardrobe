"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import ItemTray from "./ItemTray";
import { OUTFIT_ROWS } from "./rows";
import SwipeStrip from "./SwipeStrip";
import { addPiece, piecesIn, removePiece, slotCapacity, swapPiece } from "@/lib/outfit";
import type { Category, Item } from "@/lib/types";

type Base = "separates" | "dress";

const BASE_CATEGORIES: Record<Base, readonly Category[]> = {
  separates: ["top", "bottom"],
  dress: ["dress"],
};

/** Categories an outfit works without. They take no space until the user adds one. */
const OPTIONAL: readonly Category[] = ["scarf", "outerwear", "bag", "accessory"];

type OutfitCanvasProps = {
  /** The whole wardrobe: the chosen pieces and their alternatives come from here. */
  items: Item[];
  pieceIds: string[];
  /**
   * Receives an updater rather than a finished list, because two rows can settle within the
   * same render and a plain value from the second would undo the first.
   */
  onChange: (update: (pieceIds: string[]) => string[]) => void;
  /** A piece that stays in the outfit: it can't be swiped away or removed. */
  fixedId?: string;
  /** Whether empty rows link to adding clothes. Off when the clothes belong to someone else. */
  canAddClothes?: boolean;
};

/** Editable flat-lay of one outfit. The parent owns the outfit; this component only proposes changes. */
export default function OutfitCanvas({ items, pieceIds, onChange, fixedId, canAddClothes = true }: OutfitCanvasProps) {
  const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const owns = (categories: readonly Category[]) => items.some((item) => categories.includes(item.category));
  const ownsShoes = owns(["shoes"]);
  const canSwitchBase = owns(BASE_CATEGORIES.dress) && owns(BASE_CATEGORIES.separates);

  const [base, setBase] = useState<Base>(() => {
    const wearsDress = piecesIn(pieceIds, "dress", itemsById).length > 0;
    const onlyOwnsDresses = owns(BASE_CATEGORIES.dress) && !owns(BASE_CATEGORIES.separates);
    return wearsDress || onlyOwnsDresses ? "dress" : "separates";
  });
  // Pieces of the inactive base, kept so that switching back restores them.
  const [parkedIds, setParkedIds] = useState<string[]>([]);

  function switchBase(next: Base) {
    if (next === base) return;
    const leaving = BASE_CATEGORIES[base].flatMap((c) => piecesIn(pieceIds, c, itemsById)).map((item) => item.id);
    onChange((ids) => [...ids.filter((id) => !leaving.includes(id)), ...parkedIds.filter((id) => !ids.includes(id))]);
    setParkedIds(leaving);
    setBase(next);
  }

  // An empty row has no piece and must never count as fixed: it needs its blank card.
  const isFixed = (piece: Item | null) => piece !== null && piece.id === fixedId;

  const [trayCategory, setTrayCategory] = useState<Category | null>(null);
  const trayRow = OUTFIT_ROWS.find((row) => row.category === trayCategory);

  function select(currentId: string | null, nextId: string | null) {
    onChange((ids) => {
      if (nextId === null) return currentId ? removePiece(ids, currentId) : ids;
      if (currentId) return swapPiece(ids, currentId, nextId);
      const item = itemsById.get(nextId);
      return item ? addPiece(ids, item, itemsById) : ids;
    });
  }

  return (
    <div>
      {canSwitchBase && (
        <div role="group" aria-label="Outfit base" className="mx-auto mb-3 flex w-fit rounded-full bg-white p-1 text-sm">
          {(["separates", "dress"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={base === option}
              onClick={() => switchBase(option)}
              className={`rounded-full px-4 py-1.5 transition-colors ${
                base === option ? "bg-stone-900 text-white" : "text-stone-600"
              }`}
            >
              {option === "separates" ? "Top + bottom" : "Dress"}
            </button>
          ))}
        </div>
      )}

      <div className="mb-4 flex flex-wrap justify-center gap-2">
        {OUTFIT_ROWS.filter(
          ({ category }) =>
            // Without any shoes in the wardrobe an empty row would be pointless, so they are offered here too.
            (OPTIONAL.includes(category) || (category === "shoes" && !ownsShoes)) &&
            piecesIn(pieceIds, category, itemsById).length < slotCapacity(category),
        ).map(({ category, label }) => (
          <button
            key={category}
            type="button"
            onClick={() => setTrayCategory(category)}
            className="rounded-full px-3 py-1.5 text-sm text-stone-600 ring-1 ring-stone-300 hover:bg-white"
          >
            + {label}
          </button>
        ))}
      </div>

      {/* Negative margins cancel the page padding, so rows reach the edges of a phone screen. */}
      <div className="-mx-4 grid grid-cols-2">
        {OUTFIT_ROWS.map(({ category, label, rowClass, alignClass }) => {
          const pieces = piecesIn(pieceIds, category, itemsById);
          const expected = (category === "shoes" && ownsShoes) || BASE_CATEGORIES[base].includes(category);
          // A planned outfit may layer pieces outside the active base, e.g. a top over a dress.
          if (pieces.length === 0 && !expected) return null;

          const owned = items.filter((item) => item.category === category);
          if (owned.length === 0) return canAddClothes ? <EmptyRow key={category} label={label} /> : null;

          // One strip per piece, so an outfit with two tops shows both.
          const slots: (Item | null)[] = pieces.length > 0 ? pieces : [null];
          return slots.map((piece, i) => (
            <SwipeStrip
              key={`${category}-${i}`}
              label={label}
              // An accessory without a neighbour takes the whole line, so it isn't stuck on the left.
              rowClass={category === "accessory" && slots.length % 2 === 1 && i === slots.length - 1 ? `col-span-2 ${rowClass}` : rowClass}
              alignClass={alignClass}
              items={
                piece && isFixed(piece)
                  ? [piece]
                  : owned.filter((item) => item.id === piece?.id || !pieceIds.includes(item.id))
              }
              selectedId={piece?.id ?? null}
              onSelect={(nextId) => select(piece?.id ?? null, nextId)}
              allowBlank={expected && slots.length === 1 && !isFixed(piece)}
              removable={!isFixed(piece)}
              onBrowse={() => setTrayCategory(category)}
            />
          ));
        })}
      </div>

      {trayRow && (
        <ItemTray
          title={trayRow.label}
          items={items.filter((item) => item.category === trayRow.category && !pieceIds.includes(item.id))}
          onPick={(item) => {
            onChange((ids) => addPiece(ids, item, itemsById));
            setTrayCategory(null);
          }}
          onClose={() => setTrayCategory(null)}
        />
      )}
    </div>
  );
}

/** Stands in for a row when the wardrobe has nothing of that category yet. */
function EmptyRow({ label }: { label: string }) {
  return (
    <Link
      href="/wardrobe/new"
      className="col-span-2 mx-auto my-6 text-sm text-stone-500 underline underline-offset-4 hover:text-stone-800"
    >
      {label}: add one to your wardrobe
    </Link>
  );
}

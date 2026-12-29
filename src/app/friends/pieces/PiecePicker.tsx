"use client";

import { useState } from "react";
import Image from "next/image";
import CategoryChips from "@/components/CategoryChips";
import { smallPhoto } from "@/lib/photos";
import type { Category, Item } from "@/lib/types";
import { setPieceShared } from "../actions";

/** Grid of the user's clothes where every tap is saved at once. */
export default function PiecePicker({ items, hiddenIds }: { items: Item[]; hiddenIds: string[] }) {
  const [hidden, setHidden] = useState(() => new Set(hiddenIds));
  // A second tap must wait for the first, or the two could be saved in the wrong order.
  const [savingIds, setSavingIds] = useState<ReadonlySet<string>>(new Set());
  const [category, setCategory] = useState<Category | null>(null);
  const [error, setError] = useState<string | null>(null);

  function mark(id: string, isHidden: boolean) {
    setHidden((ids) => {
      const next = new Set(ids);
      if (isHidden) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function toggle({ id, name }: Item) {
    const hide = !hidden.has(id);
    setError(null);
    mark(id, hide);
    setSavingIds((ids) => new Set(ids).add(id));
    const saved = await setPieceShared(id, !hide).catch(() => false);
    setSavingIds((ids) => new Set([...ids].filter((other) => other !== id)));
    if (!saved) {
      // Never leave a piece looking hidden while friends can still see it.
      mark(id, !hide);
      setError(`Couldn't change “${name}”. Try again.`);
    }
  }

  const shown = category ? items.filter((item) => item.category === category) : items;

  return (
    <>
      <div className="mt-4"><CategoryChips selected={category} onSelect={setCategory} /></div>
      <p aria-live="polite" className="sticky top-0 z-10 -mx-4 mt-2 bg-stone-50/95 px-4 py-2 text-sm text-stone-600">
        {error ? <span className="text-red-700">{error}</span> : `Friends see ${items.length - hidden.size} of ${items.length} pieces`}
      </p>
      <div className="mt-2 grid grid-cols-3 gap-4 sm:grid-cols-5">
        {shown.map((item) => {
          const visible = !hidden.has(item.id);
          return (
            <button key={item.id} type="button" aria-pressed={visible} aria-label={`${item.name}: visible to friends`}
              disabled={savingIds.has(item.id)} onClick={() => toggle(item)} className="text-center text-xs">
              <span className={`relative block aspect-[3/4] transition ${visible ? "" : "opacity-30 grayscale"}`}>
                {item.imageUrl && <Image src={smallPhoto(item.imageUrl)} alt="" fill unoptimized className="object-contain" />}
              </span>
              <span className={`mt-1 inline-block rounded-full px-2.5 py-1 ${visible ? "text-stone-600" : "bg-stone-200 text-stone-600"}`}>
                {visible ? "Visible" : "Hidden"}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

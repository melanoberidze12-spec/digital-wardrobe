"use client";

import { CATEGORIES, categoryPlural, type Category } from "@/lib/types";

type CategoryChipsProps = {
  /** null stands for all categories. */
  selected: Category | null;
  onSelect: (category: Category | null) => void;
};

/** Row of category filters. It scrolls sideways on phones and wraps on wide screens. */
export default function CategoryChips({ selected, onSelect }: CategoryChipsProps) {
  return (
    <div role="group" aria-label="Categories" className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:flex-wrap">
      {[null, ...CATEGORIES].map((category) => (
        <button
          key={category ?? "all"}
          type="button"
          aria-pressed={selected === category}
          onClick={(e) => {
            onSelect(category);
            // A half-visible chip slides fully into view when it is chosen.
            e.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
          }}
          className={`shrink-0 rounded-full px-4 py-2 text-sm transition-colors ${
            selected === category ? "bg-stone-900 text-white" : "text-stone-600 ring-1 ring-stone-300 ring-inset hover:bg-white"
          }`}
        >
          {category ? categoryPlural(category) : "All"}
        </button>
      ))}
    </div>
  );
}

"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import CategoryChips from "@/components/CategoryChips";
import DeleteButton from "@/components/DeleteButton";
import Sheet from "@/components/Sheet";
import { EditIcon, iconButton } from "@/components/icons";
import { smallPhoto } from "@/lib/photos";
import { CATEGORIES, NO_WARMTH, categoryLabel, categoryPlural, type Category, type Item } from "@/lib/types";
import { CURRENCY } from "@/lib/brand";
import { deleteItem } from "./actions";

const WARMTH_LABEL = { 1: "Light", 2: "Medium", 3: "Warm" } as const;

/** The wardrobe as pictures only, filtered by category. Tapping a piece opens its details. */
export default function WardrobeGrid({ items }: { items: Item[] }) {
  // Kept in the address, so going back from editing a piece returns to the same category.
  const requested = useSearchParams().get("category");
  const category = CATEGORIES.find((c) => c === requested) ?? null;
  const [openId, setOpenId] = useState<string | null>(null);

  const shown = category ? items.filter((item) => item.category === category) : items;
  // Looked up rather than stored, so the sheet closes by itself once its item is deleted.
  const open = items.find((item) => item.id === openId);

  function selectCategory(next: Category | null) {
    window.history.replaceState(null, "", next ? `?category=${next}` : window.location.pathname);
  }

  return (
    <>
      <div className="mt-5">
        <CategoryChips selected={category} onSelect={selectCategory} />
      </div>

      {shown.length === 0 ? (
        <p className="py-20 text-center text-stone-500">
          {category ? `No ${categoryPlural(category).toLowerCase()} yet.` : "Your wardrobe is empty."}{" "}
          <Link href="/wardrobe/new" className="underline underline-offset-4 hover:text-stone-800">Add one</Link>
        </p>
      ) : (
        <div className="mt-6 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4">
          {shown.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setOpenId(item.id)}
              aria-label={item.name}
              className="relative aspect-[3/4] transition-transform active:scale-[0.97] motion-reduce:transition-none"
            >
              {/* unoptimized: the link is temporary, so Next.js shouldn't try to cache-resize it. */}
              {item.imageUrl && <Image src={smallPhoto(item.imageUrl)} alt="" fill unoptimized className="object-contain" />}
            </button>
          ))}
        </div>
      )}

      {open && (
        <Sheet
          title={open.name}
          onClose={() => setOpenId(null)}
          actions={
            <>
              <Link href={`/wardrobe/${open.id}`} aria-label={`Edit ${open.name}`} title="Edit" className={iconButton}><EditIcon /></Link>
              <DeleteButton action={deleteItem} id={open.id} label={`Delete ${open.name}`}
                question={`Delete “${open.name}”?`} detail="It also disappears from your outfits and trips." />
            </>
          }
        >
          <div className="relative mx-auto h-[45dvh]">
            {open.imageUrl && <Image src={open.imageUrl} alt={open.name} fill unoptimized className="object-contain" />}
          </div>
          <dl className="mx-auto mt-6 grid max-w-sm grid-cols-[auto_1fr] gap-x-6 gap-y-2">
            <Detail label="Category" value={categoryLabel(open.category)} />
            {open.brand && <Detail label="Brand" value={open.brand} />}
            {open.price !== null && <Detail label="Price" value={`${CURRENCY}${open.price.toFixed(2).replace(/\.00$/, "")}`} />}
            <Detail label="Colour" value={open.color} />
            <Detail label="Style" value={open.formality} />
            {!NO_WARMTH.includes(open.category) && <Detail label="Warmth" value={WARMTH_LABEL[open.warmth]} />}
            <Detail label="Weight" value={`${open.weightKg} kg`} />
          </dl>
        </Sheet>
      )}
    </>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-stone-500">{label}</dt>
      <dd className="text-right first-letter:uppercase">{value}</dd>
    </>
  );
}

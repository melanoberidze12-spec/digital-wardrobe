"use client";

import Image from "next/image";
import Link from "next/link";
import { smallPhoto } from "@/lib/photos";
import type { Item } from "@/lib/types";
import Sheet from "../Sheet";

type ItemTrayProps = {
  title: string;
  items: Item[];
  onPick: (item: Item) => void;
  onClose: () => void;
};

/** Sheet with the photos of one category to choose from. */
export default function ItemTray({ title, items, onPick, onClose }: ItemTrayProps) {
  return (
    <Sheet title={title} onClose={onClose}>
      {items.length === 0 ? (
        <p className="py-8 text-center text-stone-500">
          Nothing here yet.{" "}
          <Link href="/wardrobe/new" className="underline underline-offset-4 hover:text-stone-800">
            Add one to your wardrobe
          </Link>
        </p>
      ) : (
        <div className="grid grid-cols-3 gap-4 sm:grid-cols-4">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onPick(item)}
              aria-label={item.name}
              className="relative aspect-[3/4] transition-transform active:scale-95"
            >
              {item.imageUrl && <Image src={smallPhoto(item.imageUrl)} alt="" fill unoptimized className="object-contain" />}
            </button>
          ))}
        </div>
      )}
    </Sheet>
  );
}

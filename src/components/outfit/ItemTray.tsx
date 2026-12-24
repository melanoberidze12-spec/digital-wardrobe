"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Item } from "@/lib/types";

type ItemTrayProps = {
  title: string;
  items: Item[];
  onPick: (item: Item) => void;
  onClose: () => void;
};

/**
 * Bottom sheet with the photos of one category. Mount it to open, unmount it to close.
 * The native dialog supplies the focus trap, the Escape key and the inert background.
 */
export default function ItemTray({ title, items, onPick, onClose }: ItemTrayProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={title}
      onCancel={onClose}
      // Clicks on the backdrop are dispatched to the dialog element itself.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="mx-auto mt-auto mb-0 max-h-[70dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-3xl bg-stone-50 text-stone-900 transition-transform duration-300 backdrop:bg-stone-900/30 motion-reduce:transition-none starting:translate-y-full"
    >
      <div className="px-4 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="h-10 w-10 text-xl text-stone-500 hover:text-stone-900">
            ×
          </button>
        </div>

        {items.length === 0 ? (
          <p className="py-8 text-center text-stone-500">
            Nothing here yet.{" "}
            <Link href="/wardrobe/new" className="underline underline-offset-4 hover:text-stone-800">
              Add one to your wardrobe
            </Link>
          </p>
        ) : (
          <div className="mt-2 grid grid-cols-3 gap-4 sm:grid-cols-4">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onPick(item)}
                aria-label={item.name}
                className="relative aspect-[3/4] transition-transform active:scale-95"
              >
                {item.imageUrl && <Image src={item.imageUrl} alt="" fill unoptimized className="object-contain" />}
              </button>
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
}

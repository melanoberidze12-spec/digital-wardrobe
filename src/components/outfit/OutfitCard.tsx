"use client";

import { useState, type ReactNode } from "react";
import type { Item } from "@/lib/types";
import Sheet from "../Sheet";
import FlatLay from "./FlatLay";

type OutfitCardProps = {
  pieces: Item[];
  title: string;
  /** Icon buttons for the opened outfit. */
  actions: ReactNode;
  /** Shown below the opened outfit. */
  children?: ReactNode;
};

/** Small picture of an outfit. Tapping it opens the outfit in full size with its actions. */
export default function OutfitCard({ pieces, title, actions, children }: OutfitCardProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={`${title}: ${pieces.map((piece) => piece.name).join(", ")}`}
        className="block w-full transition-transform active:scale-[0.98] motion-reduce:transition-none">
        <FlatLay size="preview" pieces={pieces} />
      </button>
      {open && (
        <Sheet title={title} actions={actions} onClose={() => setOpen(false)}>
          <FlatLay pieces={pieces} />
          {children}
        </Sheet>
      )}
    </>
  );
}

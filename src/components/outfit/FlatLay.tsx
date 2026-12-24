import Image from "next/image";
import { OUTFIT_ROWS } from "./rows";
import type { Item } from "@/lib/types";

type FlatLayProps = {
  pieces: Item[];
  size?: "full" | "preview";
};

/** Read-only view of an outfit: only the chosen pieces, laid out like the editable canvas. */
export default function FlatLay({ pieces, size = "full" }: FlatLayProps) {
  return (
    <div className="mx-auto grid w-full max-w-xs grid-cols-2">
      {OUTFIT_ROWS.flatMap(({ category, rowClass, previewClass, alignClass }) =>
        pieces
          .filter((piece) => piece.category === category)
          .map((piece) => (
            <div key={piece.id} className={`relative ${size === "full" ? rowClass : previewClass}`}>
              {piece.imageUrl && (
                <Image src={piece.imageUrl} alt={piece.name} fill unoptimized className={`object-contain ${alignClass}`} />
              )}
            </div>
          )),
      )}
    </div>
  );
}

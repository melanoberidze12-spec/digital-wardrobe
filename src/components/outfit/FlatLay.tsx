import Image from "next/image";
import { OUTFIT_ROWS } from "./rows";
import { smallPhoto } from "@/lib/photos";
import type { Category, Item } from "@/lib/types";

type FlatLayProps = {
  pieces: Item[];
  size?: "full" | "preview";
};

// Small pieces lie beside the clothes: accessories next to the top, the bag next to the shoes.
const BESIDE: readonly Category[] = ["accessory", "bag"];

/** Read-only view of an outfit: only the chosen pieces, laid out as on a mood board. */
export default function FlatLay({ pieces, size = "full" }: FlatLayProps) {
  const worn = pieces.filter((piece) => !BESIDE.includes(piece.category));
  const accessories = pieces.filter((piece) => piece.category === "accessory");
  const bags = pieces.filter((piece) => piece.category === "bag");
  const hasSide = accessories.length + bags.length > 0;
  const smallClass = `relative w-full ${size === "full" ? "h-24" : "h-11"}`;

  return (
    <div className="mx-auto flex w-full max-w-xs gap-2">
      {worn.length > 0 && (
        <div className="grid min-w-0 flex-1 grid-cols-2 content-start">
          {OUTFIT_ROWS.flatMap(({ category, rowClass, previewClass, alignClass }) =>
            worn
              .filter((piece) => piece.category === category)
              .map((piece) => <Piece key={piece.id} piece={piece} className={`relative ${size === "full" ? rowClass : previewClass}`} alignClass={alignClass} />),
          )}
        </div>
      )}
      {hasSide && (
        <div className={`flex flex-col gap-3 ${worn.length > 0 ? "w-1/4 shrink-0" : "flex-1"}`}>
          {accessories.map((piece) => <Piece key={piece.id} piece={piece} className={smallClass} />)}
          {bags.map((piece) => <Piece key={piece.id} piece={piece} className={`${smallClass} mt-auto`} />)}
        </div>
      )}
    </div>
  );
}

function Piece({ piece, className, alignClass = "object-center" }: { piece: Item; className: string; alignClass?: string }) {
  return (
    <div className={className}>
      {piece.imageUrl && (
        <Image src={smallPhoto(piece.imageUrl)} alt={piece.name} fill unoptimized className={`object-contain ${alignClass}`} />
      )}
    </div>
  );
}

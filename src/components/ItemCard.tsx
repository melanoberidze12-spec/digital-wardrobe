import Image from "next/image";
import type { Item } from "@/lib/types";

// A small reusable piece of UI: one clothing item.
// We pass the item in as a "prop", like a function argument.
export default function ItemCard({ item }: { item: Item }) {
  return (
    <div className="rounded-2xl bg-white shadow-sm ring-1 ring-stone-200 overflow-hidden">
      <div className="relative aspect-[3/4] bg-stone-100">
        <Image src={item.image} alt={item.name} fill className="object-contain" sizes="(max-width: 640px) 50vw, 25vw" />
      </div>
      <div className="p-3">
        <p className="font-medium text-stone-800 leading-snug">{item.name}</p>
        <p className="text-sm text-stone-500 capitalize">
          {item.category} · {item.color} · {item.formality}
        </p>
      </div>
    </div>
  );
}
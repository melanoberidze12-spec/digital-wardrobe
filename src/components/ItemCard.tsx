import Image from "next/image";
import type { Item } from "@/lib/types";
import { deleteItem } from "@/app/wardrobe/actions";

export default function ItemCard({ item }: { item: Item }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
      <div className="relative aspect-[3/4] bg-stone-100">
        {item.imageUrl && (
          // unoptimized: the link is temporary, so Next.js shouldn't try to cache-resize it.
          <Image src={item.imageUrl} alt={item.name} fill unoptimized className="object-contain" />
        )}
      </div>
      <div className="p-3">
        <p className="font-medium leading-snug text-stone-800">{item.name}</p>
        <p className="text-sm capitalize text-stone-500">
          {item.category} · {item.color} · {item.formality}
        </p>
        <form action={deleteItem} className="mt-2">
          <input type="hidden" name="id" value={item.id} />
          <button className="text-sm text-stone-400 hover:text-red-700">Delete</button>
        </form>
      </div>
    </div>
  );
}
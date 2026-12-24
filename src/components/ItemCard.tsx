import Image from "next/image";
import Link from "next/link";
import { categoryLabel, type Item } from "@/lib/types";
import { deleteItem } from "@/app/wardrobe/actions";

export default function ItemCard({ item }: { item: Item }) {
  return (
    <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
      <Link href={`/wardrobe/${item.id}`} aria-label={`Edit ${item.name}`} className="relative block aspect-[3/4] bg-stone-100">
        {item.imageUrl && (
          // unoptimized: the link is temporary, so Next.js shouldn't try to cache-resize it.
          <Image src={item.imageUrl} alt={item.name} fill unoptimized className="object-contain" />
        )}
      </Link>
      <div className="p-3">
        <p className="font-medium leading-snug text-stone-800">{item.name}</p>
        <p className="text-sm capitalize text-stone-500">
          {categoryLabel(item.category)} · {item.color} · {item.formality}
        </p>
        <div className="mt-2 flex justify-between text-sm">
          <Link href={`/wardrobe/${item.id}`} className="text-stone-600 hover:text-stone-900">Edit</Link>
          <form action={deleteItem}>
            <input type="hidden" name="id" value={item.id} />
            <button className="text-stone-400 hover:text-red-700">Delete</button>
          </form>
        </div>
      </div>
    </div>
  );
}
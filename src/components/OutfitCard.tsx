import Image from "next/image";
import type { Outfit } from "@/lib/planner";

// One planned outfit: its pieces side by side, like a small collage.
export default function OutfitCard({ outfit, number }: { outfit: Outfit; number: number }) {
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-stone-200">
      <p className="text-xs font-medium uppercase tracking-wide text-stone-400">Outfit {number}</p>
      <h3 className="font-semibold">{outfit.title}</h3>
      <p className="text-sm text-stone-500">{outfit.occasion}</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {outfit.items.map((item) => (
          <div key={item.id} className="relative aspect-[3/4] overflow-hidden rounded-xl bg-stone-100">
            {item.imageUrl && <Image src={item.imageUrl} alt={item.name} fill unoptimized className="object-contain" />}
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-stone-600">{outfit.note}</p>
    </div>
  );
}
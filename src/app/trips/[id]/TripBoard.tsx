"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { formatShortDay } from "@/lib/dates";
import { packFor } from "@/lib/packing";
import type { Trip } from "@/lib/trips";
import type { Item } from "@/lib/types";
import DayPlan from "./DayPlan";

type TripBoardProps = {
  trip: Trip;
  items: Item[];
  /** Suggested name for shared pictures. */
  firstName: string;
};

/**
 * All days of a trip with a shared packing list. The outfits of every day are held here, including
 * unsaved changes, so the total weight reacts to each swap and not only to confirmed outfits.
 */
export default function TripBoard({ trip, items: loadedItems, firstName }: TripBoardProps) {
  // Confirming a day refreshes the page data, and with it every signed photo link. Keeping the
  // first set prevents all photos from being downloaded again.
  const [items] = useState(loadedItems);
  const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);

  const [outfits, setOutfits] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(trip.days.map((day) => [day.id, day.pieceIds])),
  );
  const piecesOf = (dayId: string) => (outfits[dayId] ?? []).flatMap((id) => itemsById.get(id) ?? []);

  const packing = packFor(trip.days.map((day) => piecesOf(day.id)));
  const tooHeavy = packing.totalKg > trip.limitKg;

  return (
    <>
      <nav aria-label="Days" className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:none]">
        {trip.days.map((day) => (
          <a
            key={day.id}
            href={`#day-${day.date}`}
            className="shrink-0 rounded-2xl px-3 py-2 text-center text-sm ring-1 ring-stone-200 hover:bg-white"
          >
            <span className="block font-medium">{formatShortDay(day.date)}{day.confirmed && " ✓"}</span>
            <span className="text-stone-500">{day.rainChance >= 50 ? "🌧" : "☀️"} {day.max}°</span>
          </a>
        ))}
      </nav>

      {trip.days.map((day) => (
        <DayPlan
          key={day.id}
          tripId={trip.id}
          day={day}
          items={items}
          pieces={piecesOf(day.id)}
          pieceIds={outfits[day.id] ?? []}
          firstName={firstName}
          onChange={(update) => setOutfits((all) => ({ ...all, [day.id]: update(all[day.id] ?? []) }))}
        />
      ))}

      <div className="mt-16 grid gap-10 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-semibold">Packing list</h2>
          <p className="text-sm text-stone-500">Pieces worn on several days are packed, and weighed, once.</p>
          <ul className="mt-4 flex flex-col gap-2">
            {packing.items.map((item) => (
              <li key={item.id} className="flex items-center gap-3">
                <span className="relative h-12 w-10 shrink-0">
                  {item.imageUrl && <Image src={item.imageUrl} alt="" fill unoptimized className="object-contain" />}
                </span>
                <span className="text-stone-700">{item.name}</span>
                <span className="ml-auto text-sm text-stone-500">{item.weightKg} kg</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-8">
          {trip.missingPiece && (
            <div>
              <h2 className="text-lg font-semibold">One missing piece</h2>
              <p className="mt-1 text-stone-800">{trip.missingPiece.description}</p>
              <p className="text-sm text-stone-600">{trip.missingPiece.why}</p>
              <a href={trip.missingPiece.shopUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-medium underline">
                Find it in shops →
              </a>
            </div>
          )}
          {trip.tips.length > 0 && (
            <div>
              <h2 className="text-lg font-semibold">Packing tips</h2>
              <ul className="mt-2 list-disc pl-5 text-stone-700">
                {trip.tips.map((tip, i) => <li key={i}>{tip}</li>)}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Stays in view while scrolling, so the effect of every swap on the luggage is visible. */}
      <div className="sticky bottom-0 z-20 -mx-4 mt-10 border-t border-stone-200 bg-stone-50/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center backdrop-blur">
        <p aria-live="polite" className={tooHeavy ? "font-medium text-red-700" : "text-stone-700"}>
          Suitcase: {packing.items.length} {packing.items.length === 1 ? "piece" : "pieces"} · {packing.totalKg} of {trip.limitKg} kg
          {tooHeavy && " (too heavy)"}
        </p>
      </div>
    </>
  );
}

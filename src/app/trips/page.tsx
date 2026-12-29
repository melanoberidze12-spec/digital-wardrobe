import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { smallPhoto } from "@/lib/photos";
import { formatRange } from "@/lib/dates";
import { getItems } from "@/lib/items";
import { getTrips } from "@/lib/trips";

export const metadata: Metadata = { title: "Trips" };

const PREVIEW_PIECES = 5;

export default async function TripsPage() {
  const [trips, items] = await Promise.all([getTrips(), getItems()]);
  const itemsById = new Map(items.map((item) => [item.id, item]));

  return (
    <section>
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">My trips</h1>
        <Link href="/trips/new" className="rounded-xl bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700">
          + Plan a trip
        </Link>
      </div>

      {trips.length === 0 ? (
        <p className="py-20 text-center text-stone-500">No trips yet. Plan one and get an outfit for every day.</p>
      ) : (
        <ul className="mt-6 divide-y divide-stone-200">
          {trips.map((trip) => {
            const confirmed = trip.days.filter((day) => day.confirmed).length;
            const pieces = [...new Set(trip.days.flatMap((day) => day.pieceIds))].flatMap((id) => itemsById.get(id) ?? []);
            return (
              <li key={trip.id}>
                <Link href={`/trips/${trip.id}`} className="group flex flex-wrap items-center gap-x-6 gap-y-3 py-6">
                  <div className="min-w-40 flex-1">
                    <h2 className="text-lg font-semibold group-hover:underline">{trip.title}</h2>
                    <p className="text-stone-500">{formatRange(trip.startDate, trip.endDate)}</p>
                    <p className="text-sm text-stone-500">
                      {confirmed === trip.days.length ? "All outfits confirmed ✓" : `${confirmed} of ${trip.days.length} outfits confirmed`}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {pieces.slice(0, PREVIEW_PIECES).map((piece) => (
                      <span key={piece.id} className="relative h-20 w-14">
                        {piece.imageUrl && <Image src={smallPhoto(piece.imageUrl)} alt="" fill unoptimized className="object-contain" />}
                      </span>
                    ))}
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

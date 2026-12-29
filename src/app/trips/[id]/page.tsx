import { cache } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatRange } from "@/lib/dates";
import { getItems } from "@/lib/items";
import { UUID_PATTERN } from "@/lib/outfit";
import { getFirstName } from "@/lib/profile";
import { getTrip } from "@/lib/trips";
import DeleteButton from "@/components/DeleteButton";
import { EditIcon, iconButton } from "@/components/icons";
import { deleteTrip } from "../actions";
import TripBoard from "./TripBoard";

// The title and the page both need the trip; cache() makes them share one query per request.
const loadTrip = cache(async (id: string) => (UUID_PATTERN.test(id) ? getTrip(id) : null));

export async function generateMetadata({ params }: PageProps<"/trips/[id]">): Promise<Metadata> {
  const trip = await loadTrip((await params).id);
  return { title: trip ? `${trip.title} trip` : "Trip not found" };
}

export default async function TripPage({ params }: PageProps<"/trips/[id]">) {
  const { id } = await params;
  const [trip, items, firstName] = await Promise.all([loadTrip(id), getItems(), getFirstName()]);
  if (!trip) notFound();

  return (
    <section>
      <div className="flex items-start justify-between gap-4">
        <div>
          <Link href="/trips" className="text-sm text-stone-500 hover:text-stone-800">← My trips</Link>
          <h1 className="mt-2 text-2xl font-bold">{trip.title}</h1>
          <p className="text-stone-500">
            {[trip.country !== trip.title && trip.country, formatRange(trip.startDate, trip.endDate)].filter(Boolean).join(" · ")}
          </p>
        </div>
        <div className="flex shrink-0">
          <Link href={`/trips/${trip.id}/edit`} aria-label="Change trip details" title="Change trip details" className={iconButton}><EditIcon /></Link>
          <DeleteButton action={deleteTrip} id={trip.id} label="Delete trip" question="Delete this trip?" detail="All its outfits are deleted too." />
        </div>
      </div>
      <TripBoard trip={trip} items={items} firstName={firstName} />
    </section>
  );
}

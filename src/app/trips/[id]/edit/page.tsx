import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getItems } from "@/lib/items";
import { UUID_PATTERN } from "@/lib/outfit";
import { getTrip } from "@/lib/trips";
import TripForm from "../../new/TripForm";

export const metadata: Metadata = { title: "Change trip" };

export default async function EditTripPage({ params }: PageProps<"/trips/[id]/edit">) {
  const { id } = await params;
  const [trip, items] = await Promise.all([UUID_PATTERN.test(id) ? getTrip(id) : null, getItems()]);
  if (!trip) notFound();

  return (
    <section className="max-w-md">
      <Link href={`/trips/${trip.id}`} className="text-sm text-stone-500 hover:text-stone-800">← Back to the trip</Link>
      <h1 className="mt-2 text-2xl font-bold">Change trip</h1>
      <TripForm items={items} trip={trip} />
    </section>
  );
}

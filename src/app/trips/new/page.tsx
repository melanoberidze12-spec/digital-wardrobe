import type { Metadata } from "next";
import Link from "next/link";
import { getItems } from "@/lib/items";
import TripForm from "./TripForm";

export const metadata: Metadata = { title: "Plan a trip" };

export default async function NewTripPage() {
  const items = await getItems();
  return (
    <section className="max-w-md">
      <Link href="/trips" className="text-sm text-stone-500 hover:text-stone-800">← My trips</Link>
      <h1 className="mt-2 text-2xl font-bold">Plan a trip</h1>
      <TripForm items={items} />
    </section>
  );
}

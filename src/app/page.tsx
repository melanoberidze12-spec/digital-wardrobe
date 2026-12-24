import Link from "next/link";

export default function Home() {
  return (
    <section className="flex flex-col items-start gap-5 py-12">
      <h1 className="text-4xl font-bold tracking-tight">Pack outfits, not just clothes.</h1>
      <p className="max-w-xl text-lg text-stone-600">
        Tell it where you&apos;re going. It checks the weather and plans outfits from the clothes you already own,
        within your luggage limit.
      </p>
      <div className="flex gap-3">
        <Link href="/trips/new" className="rounded-xl bg-stone-900 px-5 py-2.5 font-medium text-white hover:bg-stone-700">
          Plan a trip
        </Link>
        <Link href="/wardrobe" className="rounded-xl px-5 py-2.5 font-medium ring-1 ring-stone-300 hover:bg-white">
          See my wardrobe
        </Link>
      </div>
    </section>
  );
}
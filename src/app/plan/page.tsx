import Link from "next/link";
import Image from "next/image";
import { findPlace, getTripWeather, type Place } from "@/lib/weather";
import { getItems } from "@/lib/items";
import { planTrip, type TripPlan } from "@/lib/planner";
import OutfitCard from "@/components/OutfitCard";
import type { DayWeather } from "@/lib/types";

export default async function PlanPage({ searchParams }: PageProps<"/plan">) {
  const q = await searchParams;
  const city = String(q.city ?? "");
  const from = String(q.from ?? "");
  const to = String(q.to ?? "");
  const kg = Number(q.kg ?? 7);
  const plans = String(q.plans ?? "").slice(0, 200);
  const headscarf = q.headscarf === "1";

  if (!city || !from || !to || from > to) {
    return <Problem text="Please fill in the city and valid dates." />;
  }

  const result = await loadTrip(city, from, to);
  if ("error" in result) return <Problem text={result.error} />;
  const { place, days } = result;

  const items = await getItems();
  if (items.length < 2) {
    return <Problem text="Add at least a top and a bottom to your wardrobe first." link="/wardrobe/new" />;
  }

  let plan: TripPlan | null = null;
  try {
    plan = await planTrip({ items, days, place: `${place.name}, ${place.country}`, kg, plans, headscarf });
  } catch (err) {
    console.error("Planning failed:", err);
  }

  const coldest = Math.min(...days.map((d) => d.min));
  const warmest = Math.max(...days.map((d) => d.max));
  const rainyDays = days.filter((d) => d.rainChance >= 50).length;

  return (
    <section>
      <Link href="/trip" className="text-sm text-stone-500 hover:text-stone-800">← Change trip</Link>
      <h1 className="mt-2 text-2xl font-bold">{place.name}, {place.country}</h1>
      <p className="text-stone-500">
        {days.length} days · {coldest}°C to {warmest}°C · {rainyDays} rainy {rainyDays === 1 ? "day" : "days"}
      </p>

      <div className="mt-6 flex gap-2 overflow-x-auto pb-2">
        {days.map((d) => (
          <div key={d.date} className="min-w-24 rounded-xl bg-white p-3 text-center ring-1 ring-stone-200">
            <p className="text-xs text-stone-500">
              {new Date(d.date + "T00:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}
            </p>
            <p className="mt-1 font-semibold">{d.max}° / {d.min}°</p>
            <p className="text-xs text-stone-500">{d.rainChance >= 50 ? "🌧 rain" : "☀️ dry"}</p>
            {d.estimated && <p className="mt-1 text-[10px] text-amber-700">estimate</p>}
          </div>
        ))}
      </div>

      {!plan ? (
        <p className="mt-8 rounded-2xl bg-red-50 p-5 text-red-800">
          The AI couldn&apos;t plan your outfits right now. Refresh the page to try again.
        </p>
      ) : (
        <>
          <h2 className="mt-10 text-xl font-bold">Your outfits</h2>
          {plan.outfits.length === 0 ? (
            <p className="mt-3 text-stone-600">Not enough matching pieces for an outfit yet. Add more clothes.</p>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {plan.outfits.map((o, i) => <OutfitCard key={i} outfit={o} number={i + 1} />)}
            </div>
          )}

          <div className="mt-10 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl bg-white p-5 ring-1 ring-stone-200">
              <h2 className="font-semibold">Packing list</h2>
              <p className={`text-sm ${plan.packingKg > kg ? "text-red-700" : "text-emerald-700"}`}>
                {plan.packing.length} pieces · {plan.packingKg} kg of your {kg} kg
              </p>
              <ul className="mt-3 flex flex-col gap-2">
                {plan.packing.map((item) => (
                  <li key={item.id} className="flex items-center gap-3">
                    <span className="relative h-12 w-10 shrink-0 overflow-hidden rounded-lg bg-stone-100">
                      {item.imageUrl && <Image src={item.imageUrl} alt="" fill unoptimized className="object-contain" />}
                    </span>
                    <span className="text-stone-700">{item.name}</span>
                    <span className="ml-auto text-sm text-stone-400">{item.weightKg} kg</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col gap-4">
              {plan.missingPiece && (
                <div className="rounded-2xl bg-amber-50 p-5 ring-1 ring-amber-200">
                  <h2 className="font-semibold">One missing piece</h2>
                  <p className="mt-1 text-stone-800">{plan.missingPiece.description}</p>
                  <p className="text-sm text-stone-600">{plan.missingPiece.why}</p>
                  <a href={plan.missingPiece.shopUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-medium underline">
                    Find it in shops →
                  </a>
                </div>
              )}
              {plan.tips.length > 0 && (
                <div className="rounded-2xl bg-white p-5 ring-1 ring-stone-200">
                  <h2 className="font-semibold">Packing tips</h2>
                  <ul className="mt-2 list-disc pl-5 text-stone-700">
                    {plan.tips.map((t, i) => <li key={i}>{t}</li>)}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

// Gets the place and its weather. Returns either the data or an error message.
type TripData = { place: Place; days: DayWeather[] } | { error: string };

async function loadTrip(city: string, from: string, to: string): Promise<TripData> {
  try {
    const place = await findPlace(city);
    if (!place) return { error: `I couldn't find "${city}". Try another spelling.` };
    const days = await getTripWeather(place, from, to);
    return { place, days };
  } catch {
    return { error: "The weather service didn't answer. Try again in a minute." };
  }
}

function Problem({ text, link = "/trip" }: { text: string; link?: string }) {
  return (
    <section>
      <p className="text-stone-700">{text}</p>
      <Link href={link} className="mt-3 inline-block underline">Continue</Link>
    </section>
  );
}
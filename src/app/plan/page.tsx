import Link from "next/link";
import { findPlace, getTripWeather, type Place } from "@/lib/weather";
import { wardrobe } from "@/lib/wardrobe";
import type { DayWeather } from "@/lib/types";

// This is a SERVER component: it runs on the server, so it can fetch data
// before the page is sent to the browser. searchParams = the values from the URL.
export default async function PlanPage({ searchParams }: PageProps<"/plan">) {
  const q = await searchParams;
  const city = String(q.city ?? "");
  const from = String(q.from ?? "");
  const to = String(q.to ?? "");
  const kg = Number(q.kg ?? 7);

  if (!city || !from || !to || from > to) {
    return <Problem text="Please fill in the city and valid dates." />;
  }

  const result = await loadTrip(city, from, to);
  if ("error" in result) return <Problem text={result.error} />;
  const { place, days } = result;

  const coldest = Math.min(...days.map((d) => d.min));
  const warmest = Math.max(...days.map((d) => d.max));
  const rainyDays = days.filter((d) => d.rainChance >= 50).length;
  const wardrobeKg = wardrobe.reduce((sum, item) => sum + item.weightKg, 0);

  return (
    <section>
      <Link href="/trip" className="text-sm text-stone-500 hover:text-stone-800">← Change trip</Link>
      <h1 className="mt-2 text-2xl font-bold">
        {place.name}, {place.country}
      </h1>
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

      <div className="mt-8 rounded-2xl bg-white p-5 ring-1 ring-stone-200">
        <h2 className="font-semibold">What this weather means</h2>
        <ul className="mt-2 list-disc pl-5 text-stone-700">
          {coldest < 12 && <li>Cool evenings: bring a warm layer (jacket or knit).</li>}
          {rainyDays > 0 && <li>Some rain: a light waterproof layer or umbrella.</li>}
          {warmest >= 20 && <li>Warm afternoons: breathable fabrics for the day.</li>}
          <li>Your current wardrobe weighs about {wardrobeKg.toFixed(1)} kg of your {kg} kg limit.</li>
        </ul>
        <p className="mt-4 text-sm text-stone-500">Outfit planning arrives in Phase 3 (AI).</p>
      </div>
    </section>
  );
}

// Gets the place and its weather. Returns either the data or an error message.
// try/catch: if the internet or the weather service fails, we get a message instead of a crash.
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

function Problem({ text }: { text: string }) {
  return (
    <section>
      <p className="text-stone-700">{text}</p>
      <Link href="/trip" className="mt-3 inline-block underline">Back to the trip form</Link>
    </section>
  );
}
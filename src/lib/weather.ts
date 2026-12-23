import type { DayWeather } from "./types";

// Open-Meteo is free and needs no API key.
// 1) Geocoding turns a city name into coordinates.
// 2) The forecast API gives up to 16 days ahead.
// 3) For days further away, we use the same dates last year (archive API) as an estimate.

export type Place = { name: string; country: string; latitude: number; longitude: number };

export async function findPlace(city: string): Promise<Place | null> {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  return data.results?.[0] ?? null;
}

// Adds n days to a "YYYY-MM-DD" date and returns the same format.
function addDays(date: string, n: number): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function fetchDays(base: string, place: Place, from: string, to: string, estimated: boolean) {
  const params = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    start_date: from,
    end_date: to,
    daily: estimated
      ? "temperature_2m_max,temperature_2m_min,precipitation_sum"
      : "temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: "auto",
  });
  const res = await fetch(`${base}?${params}`);
  if (!res.ok) throw new Error(`Weather request failed (${res.status})`);
  const d = (await res.json()).daily;
  return d.time.map((date: string, i: number): DayWeather => ({
    date,
    min: Math.round(d.temperature_2m_min[i]),
    max: Math.round(d.temperature_2m_max[i]),
    // The archive has no "chance of rain", so we turn rain amount into a rough yes/no.
    rainChance: estimated ? (d.precipitation_sum[i] > 1 ? 60 : 10) : d.precipitation_probability_max[i] ?? 0,
    estimated,
  }));
}

export async function getTripWeather(place: Place, from: string, to: string): Promise<DayWeather[]> {
  const today = new Date().toISOString().slice(0, 10);
  const lastForecastDay = addDays(today, 15); // 16 days including today
  const days: DayWeather[] = [];

  // Part 1: days the real forecast covers.
  if (from <= lastForecastDay) {
    const end = to < lastForecastDay ? to : lastForecastDay;
    days.push(...(await fetchDays("https://api.open-meteo.com/v1/forecast", place, from, end, false)));
  }

  // Part 2: days beyond the forecast → same dates one year earlier, as an estimate.
  if (to > lastForecastDay) {
    const start = from > lastForecastDay ? from : addDays(lastForecastDay, 1);
    const lastYear = (date: string) => addDays(date, -365);
    const past = await fetchDays(
      "https://archive-api.open-meteo.com/v1/archive", place, lastYear(start), lastYear(to), true,
    );
    days.push(...past.map((d: DayWeather) => ({ ...d, date: addDays(d.date, 365) })));
  }
  return days;
}
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DATE_PATTERN, datesBetween } from "@/lib/dates";
import { getItems } from "@/lib/items";
import { MAX_PIECES, UUID_PATTERN, canMakeOutfit, isPieceList } from "@/lib/outfit";
import { planTrip, type TripPlan } from "@/lib/planner";
import { createClient } from "@/lib/supabase/server";
import { getTrip, type TripRequest } from "@/lib/trips";
import { MAX_TRIP_DAYS, type DayWeather } from "@/lib/types";
import { findPlace, getTripWeather, type Place } from "@/lib/weather";

export type TripFormState = { error: string } | null;

/**
 * Checks the weather, plans an outfit for every day, saves the trip and opens it.
 * The clothes come from the "items" fields; without any, the whole wardrobe is used.
 * With a "tripId" that trip is planned again instead, optionally keeping its confirmed days.
 */
export async function saveTrip(_prev: TripFormState, formData: FormData): Promise<TripFormState> {
  const text = (name: string) => String(formData.get(name) ?? "").trim();
  const city = text("city").slice(0, 100);
  const from = text("from");
  const to = text("to");
  const kg = Number(formData.get("kg"));

  if (!city) return { error: "Where are you going?" };
  if (!DATE_PATTERN.test(from) || !DATE_PATTERN.test(to) || from > to) return { error: "Please pick valid dates." };
  if (datesBetween(from, to, MAX_TRIP_DAYS + 1).length > MAX_TRIP_DAYS) {
    return { error: `Trips can be up to ${MAX_TRIP_DAYS} days long.` };
  }
  if (!(kg >= 1 && kg <= 40)) return { error: "The luggage limit should be between 1 and 40 kg." };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in again." };

  const wardrobe = await getItems();
  if (!canMakeOutfit(wardrobe)) return { error: "Add at least a top and a bottom, or a dress, to your wardrobe first." };
  const pickedIds = new Set(formData.getAll("items").map(String));
  const items = pickedIds.size > 0 ? wardrobe.filter((item) => pickedIds.has(item.id)) : wardrobe;
  if (!canMakeOutfit(items)) return { error: "Pick at least a top and a bottom, or a dress, for this trip." };

  const tripId = text("tripId");
  const previous = UUID_PATTERN.test(tripId) ? await getTrip(tripId) : null;
  if (tripId && !previous) return { error: "This trip doesn't exist anymore." };
  const keptDays = new Map(
    formData.get("keepConfirmed") === "1"
      ? previous?.days.filter((day) => day.confirmed && day.pieceIds.length > 0).map((day) => [day.date, day])
      : [],
  );

  const forecast = await loadForecast(city, from, to);
  if ("error" in forecast) return forecast;
  const { place, days } = forecast;

  const planFor = (date: string) => text(`plan:${date}`).slice(0, 200);
  const wishes = text("plans").slice(0, 200);
  const headscarf = formData.get("headscarf") === "1";
  const openDays = days.filter((day) => !keptDays.has(day.date));
  const nameOf = new Map(wardrobe.map((item) => [item.id, item.name]));

  // When every day is kept, only the details change and the AI isn't needed.
  let plan: TripPlan = { days: [], missingPiece: previous?.missingPiece ?? null, tips: previous?.tips ?? [] };
  if (openDays.length > 0) {
    try {
      plan = await planTrip({
        items,
        leftAtHome: wardrobe.filter((item) => !items.includes(item)),
        days: openDays.map((day) => ({ ...day, plan: planFor(day.date) })),
        settledDays: days.flatMap(({ date }) => {
          const kept = keptDays.get(date);
          return kept ? [{ date, pieces: kept.pieceIds.flatMap((id) => nameOf.get(id) ?? []) }] : [];
        }),
        place: `${place.name}, ${place.country}`,
        kg,
        plans: wishes,
        headscarf,
      });
    } catch (err) {
      console.error("Planning failed:", err);
      return { error: "The outfits couldn't be planned right now. Try again in a minute." };
    }
  }
  const plannedDays = new Map(plan.days.map((day) => [day.date, day]));

  const request: TripRequest = {
    city,
    plans: Object.fromEntries(days.flatMap(({ date }) => (planFor(date) ? [[date, planFor(date)]] : []))),
    wishes,
    headscarf,
    itemIds: pickedIds.size > 0 ? items.map((item) => item.id) : [],
  };
  const trip = {
    title: place.name,
    country: place.country ?? "",
    start_date: from,
    end_date: to,
    limit_kg: kg,
    tips: plan.tips,
    missing_piece: plan.missingPiece,
    request,
  };
  const tripDays = days.map((day) => {
    const kept = keptDays.get(day.date);
    const planned = plannedDays.get(day.date);
    return {
      date: day.date,
      min_temp: day.min,
      max_temp: day.max,
      rain_chance: Math.round(day.rainChance),
      estimated: day.estimated,
      confirmed: kept !== undefined,
      activity: kept ? planFor(day.date) || kept.activity : planned?.activity ?? "",
      title: (kept ?? planned)?.title ?? "",
      note: (kept ?? planned)?.note ?? "",
      item_ids: kept?.pieceIds ?? planned?.itemIds ?? [],
    };
  });

  const { data: savedId, error } = previous
    ? await supabase.rpc("update_trip", { p_trip_id: previous.id, p_trip: trip, p_days: tripDays })
    : await supabase.rpc("create_trip", { p_trip: trip, p_days: tripDays });
  if (error) {
    console.error("Saving the trip failed:", error.code, error.message);
    return { error: "Couldn't save the trip. Try again." };
  }

  revalidatePath("/trips");
  revalidatePath(`/trips/${savedId}`);
  redirect(`/trips/${savedId}`);
}

/** Saves the outfit and plan of one day and marks the day as confirmed. Returns null on success. */
export async function confirmDay(
  tripId: string,
  dayId: string,
  pieceIds: string[],
  activity: string,
): Promise<{ error: string } | null> {
  if (!isPieceList(pieceIds)) return { error: `Pick between 1 and ${MAX_PIECES} pieces.` };

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Please log in again." };

  const { error } = await supabase.rpc("confirm_trip_day", {
    p_day_id: dayId,
    p_item_ids: pieceIds,
    p_activity: String(activity).trim().slice(0, 200),
  });
  if (error) {
    console.error("Confirming the day failed:", error.code, error.message);
    return { error: "Couldn't save this day. Try again." };
  }
  revalidatePath("/trips");
  revalidatePath(`/trips/${tripId}`);
  return null;
}

export async function deleteTrip(formData: FormData) {
  const supabase = await createClient();
  const { error } = await supabase.from("trips").delete().eq("id", String(formData.get("id")));
  if (error) {
    console.error("Deleting the trip failed:", error.code, error.message);
    return;
  }
  revalidatePath("/trips");
  redirect("/trips");
}

type Forecast = { place: Place; days: DayWeather[] } | { error: string };

async function loadForecast(city: string, from: string, to: string): Promise<Forecast> {
  try {
    const place = await findPlace(city);
    if (!place) return { error: `Couldn't find "${city}". Try another spelling.` };
    return { place, days: await getTripWeather(place, from, to) };
  } catch (err) {
    console.error("Weather request failed:", err);
    return { error: "The weather service didn't answer. Try again in a minute." };
  }
}

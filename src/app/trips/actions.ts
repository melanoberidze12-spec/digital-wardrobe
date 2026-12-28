"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { DATE_PATTERN, datesBetween } from "@/lib/dates";
import { getItems } from "@/lib/items";
import { MAX_PIECES, canMakeOutfit, isPieceList } from "@/lib/outfit";
import { planTrip, type TripPlan } from "@/lib/planner";
import { createClient } from "@/lib/supabase/server";
import { MAX_TRIP_DAYS, type DayWeather } from "@/lib/types";
import { findPlace, getTripWeather, type Place } from "@/lib/weather";

export type TripFormState = { error: string } | null;

/**
 * Checks the weather, plans an outfit for every day, saves the trip and opens it.
 * The clothes come from the "items" fields; without any, the whole wardrobe is used.
 */
export async function createTrip(_prev: TripFormState, formData: FormData): Promise<TripFormState> {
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

  const forecast = await loadForecast(city, from, to);
  if ("error" in forecast) return forecast;
  const { place, days } = forecast;

  let plan: TripPlan;
  try {
    plan = await planTrip({
      items,
      leftAtHome: wardrobe.filter((item) => !items.includes(item)),
      days: days.map((day) => ({ ...day, plan: text(`plan:${day.date}`).slice(0, 200) })),
      place: `${place.name}, ${place.country}`,
      kg,
      plans: text("plans").slice(0, 200),
      headscarf: formData.get("headscarf") === "1",
    });
  } catch (err) {
    console.error("Planning failed:", err);
    return { error: "The outfits couldn't be planned right now. Try again in a minute." };
  }

  const { data: tripId, error } = await supabase.rpc("create_trip", {
    p_trip: {
      title: place.name,
      country: place.country ?? "",
      start_date: from,
      end_date: to,
      limit_kg: kg,
      tips: plan.tips,
      missing_piece: plan.missingPiece,
    },
    p_days: days.map((day, i) => ({
      date: day.date,
      min_temp: day.min,
      max_temp: day.max,
      rain_chance: Math.round(day.rainChance),
      estimated: day.estimated,
      activity: plan.days[i].activity,
      title: plan.days[i].title,
      note: plan.days[i].note,
      item_ids: plan.days[i].itemIds,
    })),
  });
  if (error) {
    console.error("Saving the trip failed:", error.code, error.message);
    return { error: "Couldn't save the trip. Try again." };
  }

  revalidatePath("/trips");
  redirect(`/trips/${tripId}`);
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

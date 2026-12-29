import { createClient } from "@/lib/supabase/server";
import type { MissingPiece } from "./planner";
import type { DayWeather } from "./types";

export type TripDay = DayWeather & {
  id: string;
  activity: string;
  /** True once the traveller has accepted the outfit; until then it's only a suggestion. */
  confirmed: boolean;
  title: string;
  note: string;
  pieceIds: string[];
};

/** The answers of the trip form as they were given. Empty for trips planned before they were stored. */
export type TripRequest = {
  city?: string;
  /** The user's own plan per date. Days they left empty are missing. */
  plans?: Record<string, string>;
  wishes?: string;
  headscarf?: boolean;
  /** The picked clothes. Empty means the whole wardrobe. */
  itemIds?: string[];
};

export type Trip = {
  id: string;
  title: string;
  country: string;
  startDate: string;
  endDate: string;
  limitKg: number;
  tips: string[];
  missingPiece: MissingPiece | null;
  request: TripRequest;
  days: TripDay[];
};

type TripRow = {
  id: string;
  title: string;
  country: string;
  start_date: string;
  end_date: string;
  limit_kg: number;
  tips: string[];
  missing_piece: MissingPiece | null;
  request: TripRequest;
  trip_days: {
    id: string;
    date: string;
    min_temp: number;
    max_temp: number;
    rain_chance: number;
    estimated: boolean;
    activity: string;
    confirmed: boolean;
    // A single object, not a list: outfits.trip_day_id is unique.
    outfits: { title: string; note: string; outfit_items: { item_id: string; position: number }[] } | null;
  }[];
};

const COLUMNS = `
  id, title, country, start_date, end_date, limit_kg, tips, missing_piece, request,
  trip_days (
    id, date, min_temp, max_temp, rain_chance, estimated, activity, confirmed,
    outfits ( title, note, outfit_items ( item_id, position ) )
  )
`;

function toTrip(row: TripRow): Trip {
  return {
    id: row.id,
    title: row.title,
    country: row.country,
    startDate: row.start_date,
    endDate: row.end_date,
    limitKg: Number(row.limit_kg),
    tips: row.tips,
    missingPiece: row.missing_piece,
    request: row.request,
    days: row.trip_days
      .toSorted((a, b) => a.date.localeCompare(b.date))
      .map((day) => ({
        id: day.id,
        date: day.date,
        min: day.min_temp,
        max: day.max_temp,
        rainChance: day.rain_chance,
        estimated: day.estimated,
        activity: day.activity,
        confirmed: day.confirmed,
        title: day.outfits?.title ?? "",
        note: day.outfits?.note ?? "",
        pieceIds: (day.outfits?.outfit_items ?? [])
          .toSorted((a, b) => a.position - b.position)
          .map((piece) => piece.item_id),
      })),
  };
}

/** The user's trips with their days, latest first. Row-level security limits them to the user's own. */
export async function getTrips(): Promise<Trip[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trips")
    .select(COLUMNS)
    .order("start_date", { ascending: false })
    .returns<TripRow[]>();
  if (error) throw new Error(error.message);
  return data.map(toTrip);
}

/** One trip, or null when it doesn't exist or belongs to someone else. */
export async function getTrip(id: string): Promise<Trip | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("trips").select(COLUMNS).eq("id", id).returns<TripRow[]>();
  if (error) throw new Error(error.message);
  return data[0] ? toTrip(data[0]) : null;
}

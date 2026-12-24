"use client";

import { useState, useTransition } from "react";
import FlatLay from "@/components/outfit/FlatLay";
import OutfitCanvas from "@/components/outfit/OutfitCanvas";
import ShareOutfit from "@/components/outfit/ShareOutfit";
import { formatDay } from "@/lib/dates";
import { packFor } from "@/lib/packing";
import type { TripDay } from "@/lib/trips";
import type { Item } from "@/lib/types";
import { confirmDay } from "../actions";

type DayPlanProps = {
  tripId: string;
  /** The day as saved. Used to go back when an edit is cancelled. */
  day: TripDay;
  /** The whole wardrobe, so pieces can be swapped for any alternative. */
  items: Item[];
  /** The current outfit, including unsaved changes. */
  pieces: Item[];
  pieceIds: string[];
  /** Suggested name for shared pictures. */
  firstName: string;
  onChange: (update: (pieceIds: string[]) => string[]) => void;
};

/**
 * One day of a trip. A suggested outfit is open for swiping until it's confirmed. After that
 * only the outfit itself is shown, until the user chooses to edit it.
 */
export default function DayPlan({ tripId, day, items, pieces, pieceIds, firstName, onChange }: DayPlanProps) {
  const [editing, setEditing] = useState(!day.confirmed);
  const [activity, setActivity] = useState(day.activity);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  function confirm() {
    setError(null);
    startSaving(async () => {
      const result = await confirmDay(tripId, day.id, pieceIds, activity);
      if (result) setError(result.error);
      else setEditing(false);
    });
  }

  function cancel() {
    onChange(() => day.pieceIds);
    setActivity(day.activity);
    setError(null);
    setEditing(false);
  }

  return (
    <article id={`day-${day.date}`} className="scroll-mt-4 border-b border-stone-200 py-12">
      <header className="mb-6 text-center">
        <h2 className="text-xl font-semibold">{formatDay(day.date)}</h2>
        <p className="mt-1 text-stone-600">
          {day.rainChance >= 50 ? "🌧 Rain likely" : "☀️ Mostly dry"} · {day.min}° to {day.max}°
          {day.estimated && <span className="text-stone-500"> (based on last year)</span>}
        </p>
        {editing ? (
          <label className="mx-auto mt-3 block max-w-xs text-left text-sm text-stone-500">
            Plan for the day
            <input
              value={activity}
              onChange={(e) => setActivity(e.target.value)}
              maxLength={200}
              placeholder="Dinner at a restaurant"
              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-base text-stone-900"
            />
          </label>
        ) : (
          activity && <p className="mt-1 font-medium">{activity}</p>
        )}
      </header>

      {editing ? (
        <OutfitCanvas items={items} pieceIds={pieceIds} onChange={onChange} />
      ) : (
        <FlatLay pieces={pieces} />
      )}

      <footer className="mt-6 text-center">
        {editing && day.note && !day.confirmed && <p className="mx-auto mb-3 max-w-md text-sm text-stone-600">{day.note}</p>}
        <p className="text-sm text-stone-500">This outfit: {packFor([pieces]).totalKg} kg</p>
        {error && <p role="alert" className="mt-2 text-red-700">{error}</p>}
        <div className="mt-3 flex justify-center gap-3">
          {editing ? (
            <>
              <button
                type="button"
                onClick={confirm}
                disabled={saving || pieceIds.length === 0}
                className="rounded-xl bg-stone-900 px-6 py-2.5 font-medium text-white hover:bg-stone-700 disabled:opacity-40"
              >
                {saving ? "Saving…" : "Confirm outfit"}
              </button>
              {day.confirmed && (
                <button type="button" onClick={cancel} disabled={saving} className="rounded-xl px-5 py-2.5 ring-1 ring-stone-300 hover:bg-white">
                  Cancel
                </button>
              )}
            </>
          ) : (
            <>
              <button type="button" onClick={() => setEditing(true)} className="rounded-xl px-6 py-2.5 ring-1 ring-stone-300 hover:bg-white">
                Edit
              </button>
              <ShareOutfit pieces={pieces} firstName={firstName} className="rounded-xl px-6 py-2.5 ring-1 ring-stone-300 hover:bg-white" />
            </>
          )}
        </div>
      </footer>
    </article>
  );
}

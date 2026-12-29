"use client";

import { startTransition, useActionState, useState } from "react";
import { DATE_PATTERN, datesBetween, formatShortDay } from "@/lib/dates";
import { canMakeOutfit } from "@/lib/outfit";
import { MAX_TRIP_DAYS, type Item } from "@/lib/types";
import type { Trip } from "@/lib/trips";
import { saveTrip, type TripFormState } from "../actions";
import ClothesPicker from "./ClothesPicker";

/**
 * Trip details, the clothes to plan from, and an optional plan for each day, which appears once the
 * dates are chosen. With a `trip` it starts with that trip's answers and plans it again.
 */
export default function TripForm({ items, trip }: { items: Item[]; trip?: Trip }) {
  const [state, submit, pending] = useActionState<TripFormState, FormData>(saveTrip, null);
  const [from, setFrom] = useState(trip?.startDate ?? "");
  const [to, setTo] = useState(trip?.endDate ?? "");
  const [headscarf, setHeadscarf] = useState(trip?.request.headscarf ?? false);
  // Empty means the whole wardrobe.
  const [picked, setPicked] = useState<ReadonlySet<string>>(
    // Clothes deleted since then are left out.
    () => new Set(trip?.request.itemIds?.filter((id) => items.some((item) => item.id === id))),
  );
  const [picking, setPicking] = useState(false);
  const pickedItems = items.filter((item) => picked.has(item.id));
  const tooFewPicked = picked.size > 0 && !canMakeOutfit(pickedItems);
  const days = DATE_PATTERN.test(from) && DATE_PATTERN.test(to) ? datesBetween(from, to, MAX_TRIP_DAYS) : [];

  const confirmedCount = trip?.days.filter((day) => day.confirmed && day.pieceIds.length > 0).length ?? 0;

  /** What to show as the plan of a day: the user's own words where they are known. */
  function plannedActivity(date: string): string {
    const day = trip?.days.find((d) => d.date === date);
    if (!trip || !day) return "";
    // Confirming a day saves its plan as well, so that text is newer than the one from this form.
    return day.confirmed || !trip.request.plans ? day.activity : trip.request.plans[date] ?? "";
  }

  // Submitted by hand instead of through the form's action prop, because React clears the
  // fields after an action, and an error message shouldn't cost the user everything they typed.
  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    if (tooFewPicked) {
      setPicking(true); // the panel says what is missing
      return;
    }
    const formData = new FormData(e.currentTarget);
    for (const { id } of pickedItems) formData.append("items", id);
    startTransition(() => submit(formData));
  }

  const input = "mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2";
  return (
    <form onSubmit={handleSubmit} className="mt-6">
      {trip && <input type="hidden" name="tripId" value={trip.id} />}
      <fieldset disabled={pending} className="flex flex-col gap-4 disabled:opacity-60">
        <label>
          Where are you going?
          <input name="city" required maxLength={100} placeholder="Malta" defaultValue={trip && (trip.request.city ?? trip.title)} className={input} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            From
            <input name="from" type="date" required value={from} onChange={(e) => setFrom(e.target.value)} className={input} />
          </label>
          <label>
            To
            <input name="to" type="date" required min={from} value={to} onChange={(e) => setTo(e.target.value)} className={input} />
          </label>
        </div>

        {items.length > 0 && (
          <div>
            <p>Clothes to plan from</p>
            <button type="button" onClick={() => setPicking(true)} className={`${input} flex items-center justify-between gap-3 text-left`}>
              <span>{picked.size === 0 ? `Whole wardrobe (${items.length})` : `${picked.size} picked ${picked.size === 1 ? "piece" : "pieces"}`}</span>
              <span className="text-sm text-stone-500 underline underline-offset-4">{picked.size === 0 ? "Choose" : "Change"}</span>
            </button>
            {tooFewPicked && (
              <p className="mt-1 text-sm text-red-700">Pick at least a top and a bottom, or a dress.</p>
            )}
            {picked.size > 0 && headscarf && !pickedItems.some((item) => item.category === "scarf") && (
              <p className="mt-1 text-sm text-stone-600">You haven&apos;t picked a headscarf yet.</p>
            )}
          </div>
        )}

        {days.length > 0 && (
          <div>
            <p>What are your plans? <span className="text-stone-500">(optional)</span></p>
            <div className="mt-2 flex flex-col gap-2">
              {days.map((date) => (
                <label key={date} className="flex items-center gap-3">
                  <span className="w-24 shrink-0 text-sm text-stone-600">{formatShortDay(date)}</span>
                  <input name={`plan:${date}`} maxLength={200} defaultValue={plannedActivity(date)} placeholder="sightseeing, dinner…" className={`${input} mt-0`} />
                </label>
              ))}
            </div>
          </div>
        )}

        <label>
          Anything for the whole trip? <span className="text-stone-500">(optional)</span>
          <input name="plans" maxLength={200} placeholder="lots of walking, one elegant evening" defaultValue={trip?.request.wishes} className={input} />
        </label>
        <label>
          Luggage limit (kg)
          <input name="kg" type="number" min="1" max="40" step="0.5" required defaultValue={trip?.limitKg ?? 7} className={input} />
        </label>
        <label className="flex items-center gap-2">
          <input name="headscarf" type="checkbox" value="1" checked={headscarf} onChange={(e) => setHeadscarf(e.target.checked)} className="h-4 w-4 accent-stone-900" />
          Include a headscarf in every outfit
        </label>
        {confirmedCount > 0 && (
          <label className="flex items-start gap-2">
            <input name="keepConfirmed" type="checkbox" value="1" defaultChecked className="mt-1 h-4 w-4 accent-stone-900" />
            <span>
              Keep the {confirmedCount === 1 ? "outfit" : `${confirmedCount} outfits`} I&apos;ve confirmed
              <span className="block text-sm text-stone-500">Untick this to get new outfits for every day.</span>
            </span>
          </label>
        )}
      </fieldset>

      {state?.error && <p role="alert" className="mt-4 text-red-700">{state.error}</p>}
      <button
        disabled={pending}
        className="mt-5 w-full rounded-xl bg-stone-900 px-5 py-2.5 font-medium text-white hover:bg-stone-700 disabled:opacity-60"
      >
        {pending ? "Checking the weather and planning…" : trip ? "Plan again" : "Plan my outfits"}
      </button>
      {pending && <p role="status" className="mt-2 text-center text-sm text-stone-500">This can take up to half a minute.</p>}
      {picking && <ClothesPicker items={items} picked={picked} onChange={setPicked} onClose={() => setPicking(false)} />}
    </form>
  );
}

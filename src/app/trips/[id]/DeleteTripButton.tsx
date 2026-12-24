"use client";

import { deleteTrip } from "../actions";

/** Deletes the trip with all its days, after asking, because it can't be undone. */
export default function DeleteTripButton({ tripId }: { tripId: string }) {
  return (
    <form
      action={deleteTrip}
      onSubmit={(e) => {
        if (!window.confirm("Delete this trip and all its outfits?")) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={tripId} />
      <button className="py-2 text-sm text-stone-400 hover:text-red-700">Delete trip</button>
    </form>
  );
}

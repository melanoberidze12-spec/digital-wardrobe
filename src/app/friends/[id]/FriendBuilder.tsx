"use client";

import { useMemo, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { saveOutfit } from "@/app/outfits/actions";
import OutfitCanvas from "@/components/outfit/OutfitCanvas";
import type { Item } from "@/lib/types";
import { sendOutfit } from "../actions";

type FriendBuilderProps = { friendId: string; friendName: string; friendItems: Item[]; ownItems: Item[] };

/** Builds an outfit from a friend's clothes, optionally mixed with the user's own. */
export default function FriendBuilder({ friendId, friendName, friendItems, ownItems }: FriendBuilderProps) {
  const [mixing, setMixing] = useState(false);
  const [pieceIds, setPieceIds] = useState<string[]>([]);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [saving, startSaving] = useTransition();

  const items = useMemo(() => (mixing ? [...friendItems, ...ownItems] : friendItems), [mixing, friendItems, ownItems]);

  function toggleMixing() {
    // Turning it off also takes the user's own pieces out of the outfit.
    if (mixing) setPieceIds((ids) => ids.filter((id) => friendItems.some((item) => item.id === id)));
    setMixing(!mixing);
  }

  function run(action: () => Promise<{ error: string } | null>, success: string) {
    setMessage(null);
    startSaving(async () => {
      try {
        const failure = await action();
        setMessage(failure ? { kind: "error", text: failure.error } : { kind: "ok", text: success });
      } catch (err) {
        unstable_rethrow(err); // a redirect after saving also arrives as an exception
        console.error("The request failed:", err);
        setMessage({ kind: "error", text: "No connection. Try again." });
      }
    });
  }

  return (
    <>
      {ownItems.length > 0 && (
        <label className="mt-4 mb-6 flex items-center justify-center gap-2 py-1">
          <input type="checkbox" checked={mixing} onChange={toggleMixing} className="h-5 w-5 accent-stone-900" />
          Mix in my clothes
        </label>
      )}
      <OutfitCanvas items={items} pieceIds={pieceIds} onChange={setPieceIds} canAddClothes={false} />

      <div className="mx-auto mt-8 max-w-sm text-center">
        <div aria-live="polite">
          {message && (
            <p className={`mb-3 rounded-xl px-3 py-2 ${message.kind === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>
              {message.text}
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" disabled={saving || pieceIds.length === 0}
            onClick={() => run(() => sendOutfit(friendId, pieceIds), `Sent. ${friendName} finds it under Outfits.`)}
            className="truncate rounded-xl bg-stone-900 px-4 py-2.5 font-medium text-white hover:bg-stone-700 disabled:opacity-40">
            Send to {friendName}
          </button>
          <button type="button" disabled={saving || pieceIds.length === 0}
            onClick={() => run(() => saveOutfit(pieceIds), "Saved.")}
            className="rounded-xl px-4 py-2.5 font-medium ring-1 ring-stone-300 hover:bg-white disabled:opacity-40">
            Save for me
          </button>
        </div>
      </div>
    </>
  );
}

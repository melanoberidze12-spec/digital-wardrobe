"use client";

import { useState, useTransition } from "react";
import OutfitCanvas from "@/components/outfit/OutfitCanvas";
import type { Item } from "@/lib/types";
import { saveOutfit } from "../actions";

/** Owns the outfit being built from scratch, starting with an empty canvas. */
export default function OutfitBuilder({ items }: { items: Item[] }) {
  const [pieceIds, setPieceIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();

  function save() {
    setError(null);
    startSaving(async () => {
      // Redirects on success, so a result always describes a problem.
      const result = await saveOutfit(pieceIds);
      if (result) setError(result.error);
    });
  }

  return (
    <>
      <OutfitCanvas items={items} pieceIds={pieceIds} onChange={setPieceIds} />
      <div className="mt-8 text-center">
        {error && <p role="alert" className="mb-3 text-red-700">{error}</p>}
        <button
          type="button"
          onClick={save}
          disabled={saving || pieceIds.length === 0}
          className="rounded-xl bg-stone-900 px-6 py-2.5 font-medium text-white hover:bg-stone-700 disabled:opacity-40"
        >
          {saving ? "Saving…" : "Save outfit"}
        </button>
      </div>
    </>
  );
}

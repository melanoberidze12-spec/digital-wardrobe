"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { addItem } from "@/app/wardrobe/actions";
import { removeBackground } from "@/lib/client/removeBackground";
import { shrinkImage } from "@/lib/client/shrinkImage";
import { CATEGORIES, categoryLabel, type Category, type Item } from "@/lib/types";
import { checkPhoto, saveFind, type CheckedFind } from "./actions";
import Verdict from "./Verdict";

/** Photographs a piece in a shop and shows whether it fits. It is stored only when the user decides so. */
export default function ShopCheck({ wardrobe }: { wardrobe: Item[] }) {
  const [photo, setPhoto] = useState<File | null>(null);
  const [cutout, setCutout] = useState<File | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [result, setResult] = useState<CheckedFind | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  // The photo currently on screen, so that slow work on an earlier one can be ignored.
  const currentPhoto = useRef<File | null>(null);

  const shown = cutout && !showOriginal ? cutout : photo;
  const shownUrl = useMemo(() => (shown ? URL.createObjectURL(shown) : null), [shown]);
  useEffect(() => () => { if (shownUrl) URL.revokeObjectURL(shownUrl); }, [shownUrl]);

  function reset() {
    currentPhoto.current = null;
    setPhoto(null);
    setCutout(null);
    setShowOriginal(false);
    setResult(null);
    setError(null);
  }

  async function check(file: File, corrected?: CheckedFind["values"]) {
    setChecking(true);
    setError(null);
    try {
      const body = corrected ? detailsForm(corrected) : new FormData();
      body.set("photo", file);
      const answer = await checkPhoto(body);
      if ("error" in answer) setError(answer.error);
      else setResult(answer);
    } catch (err) {
      // Shops often have poor reception, so a lost connection is an expected case here.
      console.error("The check request failed:", err);
      setError("No connection. Your photo is still here, so try again.");
    } finally {
      setChecking(false);
    }
  }

  async function onPhotoChosen(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = ""; // otherwise choosing the same photo again wouldn't be noticed
    if (!file) return;
    reset();
    try {
      const small = await shrinkImage(file);
      currentPhoto.current = small;
      setPhoto(small);
      // Only improves the picture, so the answer doesn't wait for it.
      removeBackground(small)
        .then((image) => { if (currentPhoto.current === small) setCutout(image); })
        .catch((err) => console.error("Background removal failed:", err));
      await check(small);
    } catch (err) {
      console.error("The photo could not be read:", err);
      setError("Couldn't read this photo. Try another one.");
    }
  }

  function save(action: (body: FormData) => Promise<{ error: string } | null>) {
    if (!result || !shown) return;
    const body = detailsForm(result.values);
    body.set("photo", shown);
    body.set("reason", result.check.reason);
    body.set("outfits", JSON.stringify(result.check.outfits));
    setError(null);
    startSaving(async () => {
      try {
        const failure = await action(body);
        if (failure) setError(failure.error);
        else reset();
      } catch (err) {
        unstable_rethrow(err); // a redirect after saving also arrives as an exception
        console.error("The save request failed:", err);
        setError("No connection. Nothing was saved, so try again.");
      }
    });
  }

  const busy = checking || saving;
  const similar = wardrobe.filter((item) => result?.check.similarIds.includes(item.id));

  return (
    <div className="mt-6">
      <label className={`relative mx-auto flex max-w-xs cursor-pointer items-center justify-center focus-within:outline-2 focus-within:outline-stone-900 ${
        shownUrl ? "h-64" : "h-48 rounded-3xl bg-stone-900 text-white"
      }`}>
        {shownUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shownUrl} alt="The piece you are checking" className="h-full w-full object-contain" />
        ) : (
          <span className="text-lg font-medium">Take a photo</span>
        )}
        <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => onPhotoChosen(e.currentTarget)} />
      </label>
      {photo && (
        <p className="mt-2 text-center text-xs text-stone-500">
          Tap the photo to check another piece.
          {cutout && (
            <button type="button" onClick={() => setShowOriginal((v) => !v)} className="ml-2 py-2 underline underline-offset-4">
              {showOriginal ? "Remove background" : "Show original"}
            </button>
          )}
        </p>
      )}

      <div aria-live="polite">
        {checking && <p className="mt-4 text-center text-stone-600">Checking it against your wardrobe…</p>}
        {error && (
          <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-red-800">
            {error}{" "}
            {photo && !result && !checking && (
              <button type="button" onClick={() => check(photo)} className="font-medium underline">Try again</button>
            )}
          </p>
        )}
      </div>

      {result && photo && (
        <div className={`mt-4 transition-opacity ${checking ? "pointer-events-none opacity-40" : ""}`}>
          <div className="mb-4 flex flex-wrap items-center justify-center gap-2 text-sm text-stone-600">
            <span>{result.values.name}</span>
            <select
              aria-label="Category"
              value={result.values.category}
              disabled={busy}
              onChange={(e) => check(photo, { ...result.values, category: e.target.value as Category })}
              className="rounded-full border border-stone-300 bg-white px-3 py-1.5"
            >
              {CATEGORIES.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}
            </select>
          </div>

          <Verdict
            find={toPreviewItem(result.values, shownUrl ?? "")}
            outfits={result.check.outfits}
            reason={result.check.reason}
            wardrobe={wardrobe}
          />
          {similar.length > 0 && (
            <p className="mt-6 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              You already own something similar: {similar.map((item) => item.name).join(", ")}.
            </p>
          )}

          <div className="mt-8 grid grid-cols-2 gap-3">
            <button type="button" disabled={busy} onClick={() => save((body) => addItem(null, body))}
              className="rounded-xl bg-stone-900 px-4 py-2.5 font-medium text-white hover:bg-stone-700 disabled:opacity-50">
              I bought it
            </button>
            <button type="button" disabled={busy} onClick={() => save(saveFind)}
              className="rounded-xl px-4 py-2.5 font-medium ring-1 ring-stone-300 hover:bg-white disabled:opacity-50">
              Decide later
            </button>
            <button type="button" disabled={busy} onClick={reset} className="col-span-2 py-2 text-stone-500 hover:text-stone-800">
              {saving ? "Saving…" : "Skip, don't keep it"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function detailsForm({ weight_kg, warmth, ...text }: CheckedFind["values"]): FormData {
  const body = new FormData();
  for (const [key, value] of Object.entries(text)) body.set(key, value);
  body.set("warmth", String(warmth));
  body.set("weightKg", String(weight_kg));
  return body;
}

/** Gives the piece the shape of a wardrobe item, so it can be drawn in an outfit. */
function toPreviewItem({ weight_kg, ...details }: CheckedFind["values"], imageUrl: string): Item {
  return { ...details, id: "find", weightKg: weight_kg, imageUrl };
}

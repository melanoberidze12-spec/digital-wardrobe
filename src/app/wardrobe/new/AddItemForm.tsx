"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { addItem, describePhoto, neatenPhoto, type FormState } from "../actions";
import { CATEGORIES, FORMALITIES, NO_WARMTH } from "@/lib/types";
import { base64ToFile, shrinkImage } from "@/lib/client/shrinkImage";

// The form fields, kept in React state so the AI can fill them in and you can still edit them.
const EMPTY = { name: "", category: "top", color: "", formality: "casual", warmth: "2", weightKg: "0.3" };
type Fields = typeof EMPTY;
type Busy = "idle" | "reading" | "neatening";

export default function AddItemForm() {
  const [original, setOriginal] = useState<File | null>(null);  
  const [neat, setNeat] = useState<File | null>(null);          
  const [useNeat, setUseNeat] = useState(false);               
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [busy, setBusy] = useState<Busy>("idle");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);


  const [state, formAction, pending] = useActionState<FormState, FormData>(async (prev, formData) => {
    const chosen = useNeat && neat ? neat : original;
    if (!chosen) return { error: "Please add a photo." };
    formData.set("photo", chosen);
    return addItem(prev, formData);
  }, null);

  // One preview link per photo. Made once (useMemo) and freed again when the photo changes (useEffect).
  const originalUrl = useMemo(() => (original ? URL.createObjectURL(original) : null), [original]);
  const neatUrl = useMemo(() => (neat ? URL.createObjectURL(neat) : null), [neat]);
  useEffect(() => () => { if (originalUrl) URL.revokeObjectURL(originalUrl); }, [originalUrl]);
  useEffect(() => () => { if (neatUrl) URL.revokeObjectURL(neatUrl); }, [neatUrl]);

  const set = (key: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFields((f) => ({ ...f, [key]: e.target.value }));

  async function onPhotoChosen(file: File | undefined) {
    if (!file) return;
    setNeat(null);
    setUseNeat(false);
    setMessage(null);
    setBusy("reading");

    const small = await shrinkImage(file);
    setOriginal(small);

    const body = new FormData();
    body.append("photo", small);
    const result = await describePhoto(body);
    setBusy("idle");

    if ("error" in result) {
      setMessage({ kind: "error", text: result.error });
      return;
    }
    setFields({
      name: result.name,
      category: result.category,
      color: result.color,
      formality: result.formality,
      warmth: String(result.warmth),
      weightKg: String(result.weightKg),
    });
    setMessage({ kind: "ok", text: "✨ Filled in by AI. Check it and change anything that's wrong." });
  }

  async function onMakeNeat() {
    if (!original) return;
    setBusy("neatening");
    const body = new FormData();
    body.append("photo", original);
    const result = await neatenPhoto(body);
    setBusy("idle");
    if ("error" in result) {
      setMessage({ kind: "error", text: result.error });
      return;
    }
    setNeat(base64ToFile(result.data, result.mimeType));
    setUseNeat(true);
    setMessage({ kind: "ok", text: "✨ Neat version ready. Tap the photo you want, then Save." });
  }

  const input = "mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2";
  const working = busy !== "idle" || pending;

  return (
    <form action={formAction} className="mt-6 grid gap-4 sm:grid-cols-[260px_1fr]">
      <div className="flex flex-col gap-3">
        <label className="flex aspect-[3/4] cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-stone-300 bg-white text-stone-500">
          {original ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={(useNeat && neatUrl) || originalUrl || ""} alt="Preview" className="h-full w-full object-contain" />
          ) : (
            <span className="p-4 text-center">Tap to take or choose a photo</span>
          )}
          <input
            type="file"
            accept="image/*"
            className="sr-only"
            disabled={working}
            onChange={(e) => onPhotoChosen(e.target.files?.[0])}
          />
        </label>

        {original && !neat && (
          <button type="button" onClick={onMakeNeat} disabled={working}
            className="rounded-xl px-4 py-2 text-sm font-medium ring-1 ring-stone-300 hover:bg-white disabled:opacity-50">
            {busy === "neatening" ? "✨ Making it neat… (10–20 s)" : "✨ Make it neat (AI photo)"}
          </button>
        )}

        {neat && (
          // Before/after:choose which photo gets saved.
          <div className="grid grid-cols-2 gap-2 text-sm">
            {[
              { label: "Original", url: originalUrl, neatOne: false },
              { label: "Neat", url: neatUrl, neatOne: true },
            ].map(({ label, url, neatOne }) => (
              <button key={label} type="button" onClick={() => setUseNeat(neatOne)}
                className={`overflow-hidden rounded-xl bg-white ring-2 ${useNeat === neatOne ? "ring-stone-900" : "ring-stone-200"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url ?? ""} alt={label} className="aspect-square w-full object-contain" />
                <span className="block py-1">{label}{useNeat === neatOne ? " ✓" : ""}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-4">
        {busy === "reading" && <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-800">✨ Reading your photo…</p>}
        {message && (
          <p className={`rounded-xl px-3 py-2 ${message.kind === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-800"}`}>
            {message.text}
          </p>
        )}

        <fieldset disabled={busy === "reading"} className="flex flex-col gap-4 disabled:opacity-50">
          <label>
            Name
            <input name="name" required value={fields.name} onChange={set("name")} placeholder="Brown satin skirt" className={input} />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              Category
              <select name="category" required value={fields.category} onChange={set("category")} className={input}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
            <label>
              Colour
              <input name="color" required value={fields.color} onChange={set("color")} placeholder="chocolate brown" className={input} />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label>
              Style
              <select name="formality" required value={fields.formality} onChange={set("formality")} className={input}>
                {FORMALITIES.map((f) => <option key={f} value={f}>{f}</option>)}
              </select>
            </label>
            {NO_WARMTH.includes(fields.category) ? (
              // Bags and accessories: no warmth question. We still send a value, because the database needs one.
              <input type="hidden" name="warmth" value="1" />
            ) : (
              <label>
                Warmth
                <select name="warmth" required value={fields.warmth} onChange={set("warmth")} className={input}>
                  <option value="1">light</option>
                  <option value="2">medium</option>
                  <option value="3">warm</option>
                </select>
              </label>
            )}
            <label>
              Weight (kg)
              <input name="weightKg" type="number" step="0.05" min="0.05" max="5" value={fields.weightKg} onChange={set("weightKg")} className={input} />
            </label>
          </div>
        </fieldset>

        {neat && <p className="text-sm text-stone-500">Nothing is saved until you tap Save.</p>}
        {state?.error && <p className="text-red-700">{state.error}</p>}

        <div className="grid grid-cols-2 gap-3">
          <button name="next" value="another" disabled={working || !original}
            className="rounded-xl bg-stone-900 px-4 py-2.5 font-medium text-white hover:bg-stone-700 disabled:opacity-50">
            {pending ? "Saving…" : "Save & add next"}
          </button>
          <button name="next" value="done" disabled={working || !original}
            className="rounded-xl px-4 py-2.5 font-medium ring-1 ring-stone-300 hover:bg-white disabled:opacity-50">
            Save & finish
          </button>
        </div>
      </div>
    </form>
  );
}
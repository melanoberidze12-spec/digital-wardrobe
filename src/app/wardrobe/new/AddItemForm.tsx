"use client";

import { useActionState, useState } from "react";
import { addItem, describePhoto, type FormState } from "../actions";
import { CATEGORIES, FORMALITIES } from "@/lib/types";

const EMPTY = { name: "", category: "top", color: "", formality: "casual", warmth: "2", weightKg: "0.3" };
type Fields = typeof EMPTY;

export default function AddItemForm() {
  const [state, formAction, pending] = useActionState<FormState, FormData>(addItem, null);
  const [preview, setPreview] = useState<string | null>(null);
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [aiStatus, setAiStatus] = useState<"idle" | "reading" | "done" | "error">("idle");
  const [aiError, setAiError] = useState("");


  const set = (key: keyof Fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setFields((f) => ({ ...f, [key]: e.target.value }));

  async function onPhotoChosen(file: File | undefined) {
    setPreview(file ? URL.createObjectURL(file) : null);
    if (!file) return;


    setAiStatus("reading");
    const body = new FormData();
    body.append("photo", file);
    const result = await describePhoto(body);

    if ("error" in result) {
      setAiStatus("error");
      setAiError(result.error);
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
    setAiStatus("done");
  }

  const input = "mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2";
  const reading = aiStatus === "reading";

  return (
    <form action={formAction} className="mt-6 grid gap-4 sm:grid-cols-[220px_1fr]">
      <label className="flex aspect-[3/4] cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-stone-300 bg-white text-stone-500">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Preview" className="h-full w-full object-contain" />
        ) : (
          <span className="p-4 text-center">Tap to take or choose a photo</span>
        )}
        <input
          type="file"
          name="photo"
          accept="image/jpeg,image/png,image/webp"
          required
          className="sr-only"
          onChange={(e) => onPhotoChosen(e.target.files?.[0])}
        />
      </label>

      <div className="flex flex-col gap-4">
        {reading && <p className="rounded-xl bg-amber-50 px-3 py-2 text-amber-800">✨ Reading your photo…</p>}
        {aiStatus === "done" && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-emerald-800">✨ Filled in by AI. Check it and change anything that&apos;s wrong.</p>}
        {aiStatus === "error" && <p className="rounded-xl bg-red-50 px-3 py-2 text-red-800">{aiError}</p>}

        <fieldset disabled={reading} className="flex flex-col gap-4 disabled:opacity-50">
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
            <label>
              Warmth
              <select name="warmth" required value={fields.warmth} onChange={set("warmth")} className={input}>
                <option value="1">light</option>
                <option value="2">medium</option>
                <option value="3">warm</option>
              </select>
            </label>
            <label>
              Weight (kg)
              <input name="weightKg" type="number" step="0.05" min="0.05" max="5" value={fields.weightKg} onChange={set("weightKg")} className={input} />
            </label>
          </div>
        </fieldset>

        {state?.error && <p className="text-red-700">{state.error}</p>}

        <button
          disabled={pending || reading}
          className="rounded-xl bg-stone-900 px-5 py-2.5 font-medium text-white hover:bg-stone-700 disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save item"}
        </button>
      </div>
    </form>
  );
}
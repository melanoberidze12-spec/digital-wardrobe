"use client";

import { useActionState, useState } from "react";
import { addItem, type FormState } from "../actions";
import { CATEGORIES, FORMALITIES } from "@/lib/types";


export default function AddItemForm() {

  const [state, formAction, pending] = useActionState<FormState, FormData>(addItem, null);
  const [preview, setPreview] = useState<string | null>(null);

  const input = "mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2";

  return (
    <form action={formAction} className="mt-6 grid gap-4 sm:grid-cols-[220px_1fr]">
      <label className="flex aspect-[3/4] cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-stone-300 bg-white text-stone-500">
        {preview ? (
          
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Preview" className="h-full w-full object-contain" />
        ) : (
          <span className="p-4 text-center">Tap to add a photo</span>
        )}
        <input
          type="file"
          name="photo"
          accept="image/jpeg,image/png,image/webp"
          required
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            setPreview(file ? URL.createObjectURL(file) : null);
          }}
        />
      </label>

      <div className="flex flex-col gap-4">
        <label>
          Name
          <input name="name" required placeholder="Brown satin skirt" className={input} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            Category
            <select name="category" required className={input}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label>
            Colour
            <input name="color" required placeholder="chocolate brown" className={input} />
          </label>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <label>
            Style
            <select name="formality" required className={input}>
              {FORMALITIES.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
          </label>
          <label>
            Warmth
            <select name="warmth" required defaultValue="2" className={input}>
              <option value="1">light</option>
              <option value="2">medium</option>
              <option value="3">warm</option>
            </select>
          </label>
          <label>
            Weight (kg)
            <input name="weightKg" type="number" step="0.05" min="0.05" max="5" defaultValue="0.3" className={input} />
          </label>
        </div>

        {state?.error && <p className="text-red-700">{state.error}</p>}

        <button
          disabled={pending}
          className="rounded-xl bg-stone-900 px-5 py-2.5 font-medium text-white hover:bg-stone-700 disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save item"}
        </button>
      </div>
    </form>
  );
}
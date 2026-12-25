"use client";

import { useActionState } from "react";
import { shareWardrobe } from "./actions";

export default function ShareForm() {
  const [state, action, pending] = useActionState(shareWardrobe, null);
  return (
    <form action={action} className="mt-4">
      <div className="flex gap-2">
        <input
          name="email" type="email" required maxLength={254} autoCapitalize="none" autoComplete="off"
          placeholder="friend@gmail.com" aria-label="Friend's email"
          className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2"
        />
        <button disabled={pending} className="rounded-xl bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-50">
          {pending ? "Sharing…" : "Share"}
        </button>
      </div>
      <div aria-live="polite" className="text-sm">
        {state && "error" in state && <p className="mt-2 text-red-700">{state.error}</p>}
        {state && "shared" in state && (
          <p className="mt-2 text-emerald-800 [overflow-wrap:anywhere]">
            Shared with {state.shared}. They&apos;ll find your clothes under Friends when they log in with that email.
          </p>
        )}
      </div>
    </form>
  );
}

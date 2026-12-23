export default function TripPage() {
  const input = "mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2";
  return (
    <section className="max-w-md">
      <h1 className="text-2xl font-bold">Plan a trip</h1>
      <form action="/plan" className="mt-6 flex flex-col gap-4">
        <label>
          Where are you going?
          <input name="city" required defaultValue="Malta" className={input} />
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            From
            <input name="from" type="date" required defaultValue="2026-12-30" className={input} />
          </label>
          <label>
            To
            <input name="to" type="date" required defaultValue="2027-01-08" className={input} />
          </label>
        </div>
        <label>
          Luggage limit (kg)
          <input name="kg" type="number" min="1" max="40" step="0.5" defaultValue="7" className={input} />
        </label>
        <label>
          What will you do there?
          <input name="plans" placeholder="sightseeing, dinners, New Year's Eve" className={input} />
        </label>
        <label className="flex items-center gap-2">
          <input name="headscarf" type="checkbox" value="1" className="h-4 w-4 accent-stone-900" />
          Include a headscarf in every outfit
        </label>
        <button className="rounded-xl bg-stone-900 px-5 py-2.5 font-medium text-white hover:bg-stone-700">
            Plan my outfits
        </button>
      </form>
    </section>
  );
}
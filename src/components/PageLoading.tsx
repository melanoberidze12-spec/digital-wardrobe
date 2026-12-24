/** Placeholder for pages that load photos: a title bar and a few soft shapes. */
export default function PageLoading() {
  return (
    <div role="status" aria-label="Loading" className="animate-pulse motion-reduce:animate-none">
      <div className="h-8 w-48 rounded-lg bg-stone-200" />
      <div className="mt-10 grid grid-cols-2 gap-6 sm:grid-cols-3">
        {[0, 1, 2].map((i) => <div key={i} className="h-64 rounded-3xl bg-stone-100" />)}
      </div>
    </div>
  );
}

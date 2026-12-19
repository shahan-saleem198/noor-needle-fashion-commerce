export default function DashboardOverviewLoading() {
  return (
    <div aria-busy="true" aria-label="Loading vendor dashboard overview" className="space-y-7 sm:space-y-9">
      <div className="border-b border-border pb-6">
        <div className="h-3 w-28 animate-pulse rounded bg-secondary" />
        <div className="mt-4 h-11 w-64 max-w-full animate-pulse rounded bg-secondary" />
        <div className="mt-3 h-4 w-96 max-w-full animate-pulse rounded bg-secondary" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[1, 2, 3, 4].map((slot) => (
          <div key={slot} className="h-36 animate-pulse rounded-2xl border border-border bg-white" />
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="h-72 animate-pulse rounded-2xl border border-border bg-white" />
        <div className="h-72 animate-pulse rounded-2xl border border-border bg-white" />
      </div>

      <div className="h-44 animate-pulse rounded-2xl border border-border bg-white" />
    </div>
  );
}

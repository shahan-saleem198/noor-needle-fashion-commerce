export default function OrderDetailsLoading() {
  return <div className="space-y-6" aria-label="Loading order"><div className="h-3 w-32 animate-pulse bg-secondary" /><div className="h-12 w-64 animate-pulse bg-secondary" /><div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]"><div className="h-72 animate-pulse rounded-xl border border-border bg-white" /><div className="h-56 animate-pulse rounded-xl border border-border bg-white" /></div></div>;
}

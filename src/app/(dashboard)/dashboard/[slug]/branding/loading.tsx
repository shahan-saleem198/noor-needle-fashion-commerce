export default function StoreBrandingLoading() {
  return (
    <div aria-busy="true" aria-label="Loading store branding" className="space-y-6">
      <div className="border-b border-border pb-6">
        <div className="h-3 w-28 animate-pulse rounded bg-secondary" />
        <div className="mt-4 h-11 w-64 animate-pulse rounded bg-secondary" />
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <div className="h-96 animate-pulse rounded-2xl border border-border bg-white" />
        <div className="h-96 animate-pulse rounded-2xl border border-border bg-white" />
      </div>
    </div>
  );
}

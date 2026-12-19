import { LoaderCircle } from "lucide-react";

export default function CustomerOrderLoading() {
  return (
    <main className="mx-auto max-w-4xl px-5 py-10 sm:px-8" aria-busy="true">
      <div role="status" className="flex items-center gap-3 text-sm text-muted-foreground">
        <LoaderCircle className="h-4 w-4 animate-spin text-primary" aria-hidden="true" />
        <span>Verifying your guest order receipt…</span>
      </div>
      <div className="mt-7 space-y-5" aria-hidden="true">
        <div className="h-10 w-2/3 animate-pulse bg-secondary" />
        <div className="h-24 animate-pulse bg-secondary/70" />
        <div className="h-48 animate-pulse bg-secondary/50" />
      </div>
    </main>
  );
}

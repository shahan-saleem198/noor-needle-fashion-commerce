"use client";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function CustomerOrderError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-[55vh] max-w-xl items-center px-5 py-12 sm:px-8">
      <section className="w-full border border-border bg-white p-6 sm:p-9">
        <AlertCircle className="h-6 w-6 text-destructive" aria-hidden="true" />
        <h1 className="mt-4 font-editorial text-3xl">We couldn’t verify this receipt</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          The guest receipt could not be loaded right now. You can retry the verification; receipt
          access still depends on the store’s existing browser-session check.
        </p>
        <Button type="button" onClick={reset} className="mt-6">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Try again
        </Button>
      </section>
    </main>
  );
}

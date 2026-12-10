import { AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function StorefrontLoadingState() {
  return (
    <main className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
      <div className="h-3 w-24 animate-pulse rounded bg-secondary" />
      <div className="mt-5 h-12 max-w-lg animate-pulse rounded bg-secondary" />
      <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-8 sm:gap-x-6 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className="aspect-[4/5] animate-pulse bg-secondary/70" />)}
      </div>
    </main>
  );
}

export function StorefrontErrorState({ reset }: { reset: () => void }) {
  return (
    <div className="mx-auto flex min-h-[55vh] max-w-xl items-center px-5 py-12">
      <Card className="w-full">
        <CardHeader>
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive"><AlertCircle className="h-5 w-5" aria-hidden="true" /></span>
          <CardTitle className="font-editorial text-3xl">We couldn’t load this store</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-sm leading-6 text-muted-foreground">Please try again. If the issue continues, the store may be temporarily unavailable.</p>
          <Button type="button" onClick={reset}><RefreshCw className="h-4 w-4" aria-hidden="true" />Try again</Button>
        </CardContent>
      </Card>
    </div>
  );
}

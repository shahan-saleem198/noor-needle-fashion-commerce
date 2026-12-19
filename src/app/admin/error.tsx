"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Card role="alert">
      <CardHeader className="flex flex-row items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
          <AlertTriangle className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="eyebrow">Platform console unavailable</p>
          <CardTitle className="mt-1 font-editorial text-2xl">
            We could not load this administration view.
          </CardTitle>
          <CardDescription className="mt-2 leading-6">
            Reload this section or verify your platform administrator session and database
            connectivity.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <Button type="button" variant="outline" className="bg-white" onClick={reset}>
          Try again
        </Button>
      </CardContent>
    </Card>
  );
}

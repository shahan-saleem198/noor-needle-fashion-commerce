"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function StoreBrandingError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Card role="alert">
      <CardHeader className="flex flex-row items-start gap-3">
        <AlertTriangle className="mt-1 h-5 w-5 text-destructive" aria-hidden="true" />
        <div>
          <p className="eyebrow">Branding unavailable</p>
          <CardTitle className="mt-1 text-xl">Could not load branding editor</CardTitle>
          <CardDescription className="mt-1">
            Verify your workspace access and try again.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <Button type="button" variant="outline" onClick={reset}>
          Try again
        </Button>
      </CardContent>
    </Card>
  );
}

"use client";
import { Button } from "@/components/ui/button";
export default function OrderDetailsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="rounded-xl border border-border bg-white p-8"><p className="eyebrow">Order unavailable</p><h2 className="mt-2 font-editorial text-3xl">We could not load this order.</h2><p className="mt-2 text-sm text-muted-foreground">Check your workspace access and try again.</p><Button type="button" className="mt-5" onClick={reset}>Try again</Button></div>;
}

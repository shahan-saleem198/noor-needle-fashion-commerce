"use client";
import { Button } from "@/components/ui/button";
export default function OrdersError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="rounded-xl border border-border bg-white p-8"><p className="eyebrow">Orders unavailable</p><h2 className="mt-2 font-editorial text-3xl">We could not load orders.</h2><p className="mt-2 text-sm text-muted-foreground">Try again in a moment.</p><Button type="button" className="mt-5" onClick={reset}>Try again</Button></div>;
}

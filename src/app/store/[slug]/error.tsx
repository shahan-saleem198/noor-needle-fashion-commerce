"use client";

import { StorefrontErrorState } from "@/components/storefront/storefront-route-state";

export default function StorefrontError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <StorefrontErrorState reset={reset} />;
}

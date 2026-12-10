"use client";

import { CatalogErrorState } from "@/components/catalog/catalog-route-state";

export default function CollectionsError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <CatalogErrorState reset={reset} />;
}

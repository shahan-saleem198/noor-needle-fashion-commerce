"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { clearCartAction } from "@/app/store/[slug]/actions";
import { Button } from "@/components/ui/button";
import { announceCartFeedback } from "@/components/storefront/cart-feedback";

export function ClearCartButton({ storeSlug }: { storeSlug: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function handleClear() {
    if (!window.confirm("Remove all items from your shopping bag?")) return;
    setError("");
    startTransition(async () => {
      try {
        const result = await clearCartAction(storeSlug);
        if (result.error) {
          setError(result.error);
        } else {
          announceCartFeedback("Your shopping bag was cleared.");
          router.refresh();
        }
      } catch {
        setError("Could not clear your shopping bag. Please try again.");
      }
    });
  }

  return (
    <div className="space-y-1">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={pending}
        onClick={handleClear}
        className="text-xs text-muted-foreground hover:text-destructive"
      >
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
        {pending ? "Clearing bag…" : "Clear bag"}
      </Button>
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

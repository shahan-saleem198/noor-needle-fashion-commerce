"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Minus, Plus } from "lucide-react";
import { addToCartAction } from "@/app/store/[slug]/actions";
import { clampCartQuantityToAvailability, getMaxSelectableQuantity } from "@/domain/commerce/inventory-availability";
import { Button } from "@/components/ui/button";

export function AddToCartButton({
  storeSlug,
  productId,
  availableQuantity,
}: {
  storeSlug: string;
  productId: string;
  availableQuantity: number;
  }) {
  const [pending, startTransition] = useTransition();
  const maxSelectable = getMaxSelectableQuantity(availableQuantity);
  const [quantity, setQuantity] = useState(1);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const selectedQuantity = clampCartQuantityToAvailability(quantity, availableQuantity);

  function add() {
    if (maxSelectable < 1) return;
    setError("");
    setMessage("");
    const safeQuantity = selectedQuantity;
    startTransition(async () => {
      try {
        const result = await addToCartAction(storeSlug, productId, safeQuantity);
        if (result.error) {
          setError(result.error);
        } else {
          const bagCount = result.item_count ?? 0;
          const addedLabel = safeQuantity === 1 ? "item" : "items";
          const bagLabel = bagCount === 1 ? "item" : "items";
          setMessage(`Added ${safeQuantity} ${addedLabel} to your bag. Your bag has ${bagCount} ${bagLabel}.`);
        }
      } catch {
        setError("Could not add this item to your bag. Please try again.");
      }
    });
  }

  return (
    <div className="mt-8 space-y-4">
      {maxSelectable >= 1 ? (
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex h-12 items-center border border-border bg-white"
            role="group"
            aria-label="Choose quantity"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-11 w-11 rounded-none"
              aria-label="Decrease quantity"
              disabled={pending || selectedQuantity <= 1}
              onClick={() => setQuantity(Math.max(1, selectedQuantity - 1))}
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
            <span className="w-10 text-center text-sm tabular-nums" aria-live="polite">
              {selectedQuantity}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-11 w-11 rounded-none"
              aria-label="Increase quantity"
              disabled={pending || selectedQuantity >= maxSelectable}
              onClick={() => setQuantity(Math.min(maxSelectable, selectedQuantity + 1))}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>

          <Button
            type="button"
            onClick={add}
            disabled={pending}
            className="min-h-12 flex-1 rounded-none text-xs uppercase tracking-[0.16em] sm:flex-none sm:min-w-56"
          >
            {pending ? "Adding…" : "Add to bag"}
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          disabled
          className="min-h-12 w-full rounded-none text-xs uppercase tracking-[0.16em] sm:w-auto sm:min-w-60"
        >
          Currently unavailable
        </Button>
      )}
      {message ? (
        <div className="text-sm text-emerald-800" role="status">
          {message}{" "}
          <Link href={`/store/${storeSlug}/cart`} className="font-semibold underline underline-offset-4">
            View bag
          </Link>
        </div>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { removeCartItemAction, setCartQuantityAction } from "@/app/store/[slug]/actions";
import { Button } from "@/components/ui/button";
import { announceCartFeedback } from "@/components/storefront/cart-feedback";
import { canIncreaseCartQuantity } from "@/domain/commerce/cart-presentation";

export function CartLineActions({
  storeSlug,
  productId,
  productName,
  quantity,
  inventoryQuantity,
}: {
  storeSlug: string;
  productId: string;
  productName: string;
  quantity: number;
  inventoryQuantity: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function changeQuantity(next: number) {
    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const result = await setCartQuantityAction(storeSlug, productId, next);
        if (result.error) setError(result.error);
        else {
          setMessage(`${productName} quantity updated to ${next}.`);
          router.refresh();
        }
      } catch {
        setError("Could not update your bag. Please try again.");
      }
    });
  }

  function remove() {
    setError("");
    setMessage("");
    startTransition(async () => {
      try {
        const result = await removeCartItemAction(storeSlug, productId);
        if (result.error) setError(result.error);
        else {
          announceCartFeedback(`${productName} was removed from your shopping bag.`);
          router.refresh();
        }
      } catch {
        setError("Could not remove this item. Please try again.");
      }
    });
  }

  return (
    <div className="mt-3 space-y-2">
      <div className="flex items-center gap-2">
        <div className="flex h-9 items-center border border-border" role="group" aria-label={`Quantity controls for ${productName}`} aria-busy={pending}>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-none" aria-label={`Decrease ${productName} quantity`} disabled={pending || quantity <= 1} onClick={() => changeQuantity(quantity - 1)}><Minus className="h-3.5 w-3.5" aria-hidden="true" /></Button>
          <span className="w-8 text-center text-sm tabular-nums" aria-live="polite" aria-atomic="true">{quantity}</span>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-none" aria-label={`Increase ${productName} quantity`} disabled={pending || !canIncreaseCartQuantity(quantity, inventoryQuantity)} onClick={() => changeQuantity(quantity + 1)}><Plus className="h-3.5 w-3.5" aria-hidden="true" /></Button>
        </div>
        <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" aria-label={`Remove ${productName} from bag`} disabled={pending} onClick={remove}><Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />{pending ? "Updating…" : "Remove"}</Button>
      </div>
      {message ? <p className="text-xs text-emerald-800" role="status" aria-live="polite">{message}</p> : null}
      {error ? <p className="text-xs text-destructive" role="alert">{error}</p> : null}
    </div>
  );
}

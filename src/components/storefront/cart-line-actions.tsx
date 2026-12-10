"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { removeCartItemAction, setCartQuantityAction } from "@/app/store/[slug]/actions";
import { Button } from "@/components/ui/button";

export function CartLineActions({
  storeSlug,
  productId,
  quantity,
}: {
  storeSlug: string;
  productId: string;
  quantity: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function changeQuantity(next: number) {
    setError("");
    startTransition(async () => {
      const result = await setCartQuantityAction(storeSlug, productId, next);
      if (result.error) setError(result.error);
      else router.refresh();
    });
  }

  function remove() {
    setError("");
    startTransition(async () => {
      const result = await removeCartItemAction(storeSlug, productId);
      if (result.error) setError(result.error);
      else router.refresh();
    });
  }

  return (
    <div className="mt-3 space-y-2">
      <div className="flex items-center gap-2">
        <div className="flex h-9 items-center border border-border" aria-label={`Quantity ${quantity}`}>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-none" aria-label="Decrease quantity" disabled={pending || quantity <= 1} onClick={() => changeQuantity(quantity - 1)}><Minus className="h-3.5 w-3.5" aria-hidden="true" /></Button>
          <span className="w-8 text-center text-sm tabular-nums">{quantity}</span>
          <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-none" aria-label="Increase quantity" disabled={pending || quantity >= 99} onClick={() => changeQuantity(quantity + 1)}><Plus className="h-3.5 w-3.5" aria-hidden="true" /></Button>
        </div>
        <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" disabled={pending} onClick={remove}><Trash2 className="mr-1 h-3.5 w-3.5" aria-hidden="true" />Remove</Button>
      </div>
      {error ? <p className="text-xs text-destructive" role="alert">{error}</p> : null}
    </div>
  );
}

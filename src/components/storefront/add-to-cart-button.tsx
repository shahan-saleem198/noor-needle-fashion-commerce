"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { addToCartAction } from "@/app/store/[slug]/actions";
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
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function add() {
    setError("");
    setMessage("");
    startTransition(async () => {
      const result = await addToCartAction(storeSlug, productId, 1);
      if (result.error) setError(result.error);
      else setMessage(`Added to your bag. ${result.item_count ?? 0} item(s) in bag.`);
    });
  }

  return (
    <div className="mt-8 space-y-3">
      <Button type="button" onClick={add} disabled={pending || availableQuantity < 1} className="min-h-12 w-full rounded-none text-xs uppercase tracking-[0.16em] sm:w-auto sm:min-w-60">
        {pending ? "Adding…" : availableQuantity < 1 ? "Currently unavailable" : "Add to bag"}
      </Button>
      {message ? <div className="text-sm text-emerald-800" role="status">{message} <Link href={`/store/${storeSlug}/cart`} className="underline underline-offset-4">View bag</Link></div> : null}
      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
    </div>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { validateGuestOrderLookup, type GuestOrderLookupErrors, type GuestOrderLookupField } from "@/domain/commerce/guest-order-lookup";

export function GuestOrderLookupForm({
  initialStoreSlug = "",
  initialOrderNumber = "",
}: {
  initialStoreSlug?: string;
  initialOrderNumber?: string;
}) {
  const router = useRouter();
  const [storeSlug, setStoreSlug] = useState(initialStoreSlug);
  const [orderNumber, setOrderNumber] = useState(initialOrderNumber);
  const [errors, setErrors] = useState<GuestOrderLookupErrors>({});
  const [pending, startTransition] = useTransition();
  const navigationStarted = useRef(false);

  function clearFieldError(field: GuestOrderLookupField) {
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (navigationStarted.current || pending) return;

    const lookup = validateGuestOrderLookup(storeSlug, orderNumber);
    if (!lookup.valid || !lookup.storeSlug || !lookup.orderNumber) {
      setErrors(lookup.errors);
      const firstInvalidId = lookup.errors.storeSlug ? "lookup-store-slug" : "lookup-order-number";
      document.getElementById(firstInvalidId)?.focus();
      return;
    }

    setErrors({});
    navigationStarted.current = true;
    startTransition(() => {
      router.push(`/store/${encodeURIComponent(lookup.storeSlug!)}/orders/${encodeURIComponent(lookup.orderNumber!)}`);
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="lookup-store-slug">Store slug</Label>
          <Input
            id="lookup-store-slug"
            value={storeSlug}
            onChange={(event) => {
              setStoreSlug(event.target.value);
              clearFieldError("storeSlug");
            }}
            placeholder="noor-needle"
            autoCapitalize="none"
            autoComplete="off"
            aria-invalid={Boolean(errors.storeSlug)}
            aria-describedby={errors.storeSlug ? "lookup-store-error" : undefined}
            required
          />
          {errors.storeSlug ? <p id="lookup-store-error" role="alert" className="text-xs text-destructive">{errors.storeSlug}</p> : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="lookup-order-number">Order reference</Label>
          <Input
            id="lookup-order-number"
            value={orderNumber}
            onChange={(event) => {
              setOrderNumber(event.target.value);
              clearFieldError("orderNumber");
            }}
            placeholder="AF-0123456789ABCDEF"
            autoCapitalize="characters"
            autoComplete="off"
            aria-invalid={Boolean(errors.orderNumber)}
            aria-describedby={errors.orderNumber ? "lookup-order-error" : undefined}
            required
          />
          {errors.orderNumber ? <p id="lookup-order-error" role="alert" className="text-xs text-destructive">{errors.orderNumber}</p> : null}
        </div>
      </div>
      <Button type="submit" disabled={pending} aria-busy={pending}>
        <Search className="h-4 w-4" aria-hidden="true" />
        {pending ? "Opening verified receipt…" : "Verify order receipt"}
      </Button>
    </form>
  );
}

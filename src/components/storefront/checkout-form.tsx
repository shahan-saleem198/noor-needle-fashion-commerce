"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { placeOrderAction } from "@/app/store/[slug]/actions";
import { Button } from "@/components/ui/button";

const fieldClass = "mt-1 min-h-11 w-full border border-input bg-white px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

export function CheckoutForm({ storeSlug, idempotencyKey, canCheckout }: { storeSlug: string; idempotencyKey: string; canCheckout: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function submit(formData: FormData) {
    setError("");
    startTransition(async () => {
      const result = await placeOrderAction(storeSlug, idempotencyKey, formData);
      if (result.error) {
        setError(result.error);
      } else if (result.order_number) {
        router.push(`/store/${storeSlug}/orders/${result.order_number}`);
        router.refresh();
      }
    });
  }

  return (
    <form action={submit} className="space-y-7">
      <section>
        <p className="eyebrow">Contact</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-medium">Full name<input className={fieldClass} name="customer_name" autoComplete="name" maxLength={160} required /></label>
          <label className="text-xs font-medium">Email<input className={fieldClass} name="customer_email" type="email" autoComplete="email" maxLength={254} required /></label>
          <label className="text-xs font-medium sm:col-span-2">Phone<input className={fieldClass} name="customer_phone" type="tel" autoComplete="tel" maxLength={30} required /></label>
        </div>
      </section>
      <section>
        <p className="eyebrow">Delivery address</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-medium sm:col-span-2">Address line 1<input className={fieldClass} name="address_line1" autoComplete="address-line1" maxLength={200} required /></label>
          <label className="text-xs font-medium sm:col-span-2">Address line 2 <span className="font-normal text-muted-foreground">(optional)</span><input className={fieldClass} name="address_line2" autoComplete="address-line2" maxLength={200} /></label>
          <label className="text-xs font-medium">City<input className={fieldClass} name="city" autoComplete="address-level2" maxLength={100} required /></label>
          <label className="text-xs font-medium">Region / state<input className={fieldClass} name="region" autoComplete="address-level1" maxLength={100} /></label>
          <label className="text-xs font-medium">Postal code<input className={fieldClass} name="postal_code" autoComplete="postal-code" maxLength={32} /></label>
          <label className="text-xs font-medium">Country code<input className={fieldClass} name="country_code" autoComplete="country" minLength={2} maxLength={2} placeholder="US" required /></label>
        </div>
      </section>
      <div className="border border-primary/15 bg-accent/50 p-4 text-sm leading-6">
        <p className="font-medium">Online payment is unavailable.</p>
        <p className="mt-1 text-xs text-muted-foreground">Submitting creates an unpaid order request and reserves the listed inventory. No payment is taken or marked as paid.</p>
      </div>
      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
      <Button type="submit" disabled={pending || !canCheckout} className="min-h-12 w-full rounded-none text-xs uppercase tracking-[0.14em] sm:w-auto sm:min-w-64">
        {pending ? "Submitting…" : "Submit order request"}
      </Button>
    </form>
  );
}

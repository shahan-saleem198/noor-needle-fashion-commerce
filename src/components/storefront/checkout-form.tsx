"use client";

import { useRef, useState, useTransition, type ChangeEvent } from "react";
import { useRouter } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { placeOrderAction } from "@/app/store/[slug]/actions";
import { Button } from "@/components/ui/button";
import { SUPPORTED_CHECKOUT_COUNTRIES } from "@/domain/commerce/countries";
import { describePaymentStatus } from "@/domain/commerce/payment-provider";
import {
  validateCheckoutFields,
  type CheckoutFieldErrors,
  type CheckoutFieldName,
} from "@/domain/commerce/checkout-field-validation";

const fieldClass =
  "mt-1 min-h-11 w-full rounded-none border border-input bg-white px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

function CheckoutFieldError({
  field,
  errors,
}: {
  field: CheckoutFieldName;
  errors: CheckoutFieldErrors;
}) {
  const message = errors[field];
  return message ? (
    <p id={`${field}-error`} className="mt-1 text-xs font-normal text-destructive">
      {message}
    </p>
  ) : null;
}

export function CheckoutForm({
  storeSlug,
  idempotencyKey,
  canCheckout,
}: {
  storeSlug: string;
  idempotencyKey: string;
  canCheckout: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<CheckoutFieldErrors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const submissionInProgress = useRef(false);
  const paymentStatus = describePaymentStatus("not_configured");

  function submit(formData: FormData) {
    if (submissionInProgress.current || pending || !canCheckout) return;
    setError("");
    const validation = validateCheckoutFields(Object.fromEntries(formData.entries()));
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setError("Please correct the highlighted fields before submitting.");
      requestAnimationFrame(() => {
        formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      });
      return;
    }

    setFieldErrors({});
    submissionInProgress.current = true;
    startTransition(async () => {
      try {
        const result = await placeOrderAction(storeSlug, idempotencyKey, formData);
        if (result.error) {
          setError(result.error);
          submissionInProgress.current = false;
        } else if (result.order_number) {
          router.push(`/store/${storeSlug}/orders/${result.order_number}`);
          router.refresh();
        } else {
          setError("We could not confirm the order request. Please try again.");
          submissionInProgress.current = false;
        }
      } catch {
        setError("We could not submit your order request. Please try again.");
        submissionInProgress.current = false;
      }
    });
  }

  function handleFieldChange(event: ChangeEvent<HTMLFormElement>) {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    const field = target.name as CheckoutFieldName;
    if (field in fieldErrors) {
      const remainingErrors = { ...fieldErrors };
      delete remainingErrors[field];
      setFieldErrors(remainingErrors);
    }
    if (error) setError("");
  }

  function fieldProps(field: CheckoutFieldName) {
    const hasError = Boolean(fieldErrors[field]);
    return {
      className: `${fieldClass}${hasError ? " border-destructive" : ""}`,
      "aria-invalid": hasError,
      "aria-describedby": hasError ? `${field}-error` : undefined,
    };
  }

  return (
    <form ref={formRef} action={submit} onChange={handleFieldChange} aria-busy={pending} className="space-y-7">
      <section>
        <p className="eyebrow">Contact</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-medium">
            Full name
            <input
              {...fieldProps("customer_name")}
              name="customer_name"
              autoComplete="name"
              maxLength={160}
              required
            />
            <CheckoutFieldError field="customer_name" errors={fieldErrors} />
          </label>
          <label className="text-xs font-medium">
            Email
            <input
              {...fieldProps("customer_email")}
              name="customer_email"
              type="email"
              autoComplete="email"
              maxLength={254}
              required
            />
            <CheckoutFieldError field="customer_email" errors={fieldErrors} />
          </label>
          <label className="text-xs font-medium sm:col-span-2">
            Phone
            <input
              {...fieldProps("customer_phone")}
              name="customer_phone"
              type="tel"
              autoComplete="tel"
              minLength={7}
              maxLength={30}
              pattern="[+0-9() .-]{7,30}"
              required
            />
            <CheckoutFieldError field="customer_phone" errors={fieldErrors} />
          </label>
        </div>
      </section>

      <section>
        <p className="eyebrow">Delivery address</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-xs font-medium sm:col-span-2">
            Address line 1
            <input
              {...fieldProps("address_line1")}
              name="address_line1"
              autoComplete="address-line1"
              maxLength={200}
              required
            />
            <CheckoutFieldError field="address_line1" errors={fieldErrors} />
          </label>
          <label className="text-xs font-medium sm:col-span-2">
            Address line 2 <span className="font-normal text-muted-foreground">(optional)</span>
            <input
              {...fieldProps("address_line2")}
              name="address_line2"
              autoComplete="address-line2"
              maxLength={200}
            />
            <CheckoutFieldError field="address_line2" errors={fieldErrors} />
          </label>
          <label className="text-xs font-medium">
            City
            <input
              {...fieldProps("city")}
              name="city"
              autoComplete="address-level2"
              maxLength={100}
              required
            />
            <CheckoutFieldError field="city" errors={fieldErrors} />
          </label>
          <label className="text-xs font-medium">
            Region / state
            <input
              {...fieldProps("region")}
              name="region"
              autoComplete="address-level1"
              maxLength={100}
            />
            <CheckoutFieldError field="region" errors={fieldErrors} />
          </label>
          <label className="text-xs font-medium">
            Postal code
            <input
              {...fieldProps("postal_code")}
              name="postal_code"
              autoComplete="postal-code"
              maxLength={32}
            />
            <CheckoutFieldError field="postal_code" errors={fieldErrors} />
          </label>
          <label className="text-xs font-medium">
            Delivery country
            <select
              {...fieldProps("country_code")}
              name="country_code"
              autoComplete="country"
              defaultValue="PK"
              required
            >
              {SUPPORTED_CHECKOUT_COUNTRIES.map((country) => (
                <option key={country.code} value={country.code}>
                  {country.name} ({country.code})
                </option>
              ))}
            </select>
            <CheckoutFieldError field="country_code" errors={fieldErrors} />
          </label>
        </div>
      </section>

      <div className="flex items-start gap-3 border border-primary/20 bg-accent/50 p-4 text-sm leading-6">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
        <div>
          <p className="font-medium text-foreground">{paymentStatus.label}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {paymentStatus.description} Submitting creates an unpaid order request and reserves
            live inventory using an idempotent key to prevent duplicate orders.
          </p>
        </div>
      </div>

      {error ? (
        <p className="border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <Button
        type="submit"
        disabled={pending || !canCheckout}
        className="min-h-12 w-full rounded-none text-xs uppercase tracking-[0.14em] sm:w-auto sm:min-w-64"
      >
        {pending ? "Submitting order…" : "Submit order request"}
      </Button>
    </form>
  );
}

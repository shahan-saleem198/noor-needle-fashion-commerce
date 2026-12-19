"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateOrderStatusAction } from "@/app/(dashboard)/dashboard/[slug]/orders/actions";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import type { OrderStatus } from "@/domain/commerce/types";

const labels: Record<OrderStatus, string> = {
  awaiting_payment: "Awaiting payment",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const IMPORTANT_CONFIRMATIONS: Partial<Record<OrderStatus, string>> = {
  cancelled:
    "Cancel this order? This action is permanent and will automatically restore ordered item quantities to product inventory.",
  delivered: "Mark this order as delivered? Delivered orders cannot transition to another status.",
};

export function OrderStatusControl({
  tenantSlug,
  orderId,
  nextStatuses,
}: {
  tenantSlug: string;
  orderId: string;
  nextStatuses: readonly OrderStatus[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<OrderStatus | "">(nextStatuses[0] ?? "");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function submit() {
    if (!selected) return;
    const confirmationPrompt = IMPORTANT_CONFIRMATIONS[selected];
    if (confirmationPrompt && !window.confirm(confirmationPrompt)) {
      return;
    }

    setError("");
    setMessage("");
    startTransition(async () => {
      const result = await updateOrderStatusAction(tenantSlug, orderId, selected);
      if (result.error) {
        setError(result.error);
      } else {
        setMessage(result.message ?? "Order status updated.");
        router.refresh();
      }
    });
  }

  if (nextStatuses.length === 0) {
    return <p className="text-sm text-muted-foreground">No further status changes are available.</p>;
  }

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <label htmlFor="order-next-status" className="block text-xs font-medium text-foreground">
          Update order status
        </label>
        <Select
          id="order-next-status"
          value={selected}
          onChange={(event) => {
            setSelected(event.target.value as OrderStatus);
            setError("");
            setMessage("");
          }}
          disabled={pending}
          className="bg-white"
        >
          {nextStatuses.map((status) => (
            <option key={status} value={status}>
              {labels[status]}
            </option>
          ))}
        </Select>
      </div>
      {selected === "cancelled" ? (
        <p className="text-xs leading-5 text-muted-foreground">
          Cancelling restores line-item quantities back into product inventory.
        </p>
      ) : null}
      <Button
        type="button"
        variant={selected === "cancelled" ? "destructive" : "default"}
        onClick={submit}
        disabled={pending || !selected}
        className="w-full sm:w-auto"
      >
        {pending ? "Saving…" : selected === "cancelled" ? "Cancel order" : "Save status"}
      </Button>
      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-xs text-emerald-800" role="status">
          {message}
        </p>
      ) : null}
    </div>
  );
}

import { z } from "zod";
import { AppError } from "@/domain/common/errors";
import { SUPPORTED_CURRENCIES } from "@/domain/tenant/schemas";
import type { ProviderPaymentEventStatus } from "./payment-provider";
import { uuidSchema } from "./schemas";
import type { OrderStatus, PaymentStatus } from "./types";

/**
 * Valid payment_status transitions stored on public.store_orders (migration 0007).
 * Never permits paying an already-refunded order or reverting paid -> pending.
 */
export const ALLOWED_PAYMENT_TRANSITIONS: Record<PaymentStatus, readonly PaymentStatus[]> = {
  not_configured: ["pending", "paid", "failed"],
  pending: ["paid", "failed"],
  paid: ["refunded"],
  failed: ["pending", "paid"],
  refunded: [],
};

export const paymentCurrencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine(
    (code): code is (typeof SUPPORTED_CURRENCIES)[number] =>
      (SUPPORTED_CURRENCIES as readonly string[]).includes(code),
    "Unsupported payment currency",
  );

export const paymentInitiationSchema = z.object({
  tenantSlug: z.string().trim().min(3).max(48),
  orderNumber: z.string().regex(/^AF-[A-F0-9]{16}$/i, "Invalid order number"),
  idempotencyKey: uuidSchema,
});

export const normalizedWebhookPayloadSchema = z.object({
  eventId: z.string().trim().min(4).max(160),
  eventType: z.string().trim().min(2).max(120),
  providerId: z.string().trim().min(2).max(60),
  providerReference: z.string().trim().min(2).max(200),
  tenantId: uuidSchema,
  orderId: uuidSchema,
  currency: paymentCurrencySchema,
  amount: z.number().finite().positive(),
  status: z.enum(["pending", "paid", "failed", "cancelled", "refunded"]),
  occurredAt: z.string().min(4),
});

export interface PaymentAmountValidationResult {
  amountMinorUnits: number;
  currency: string;
}

export function toMinorUnits(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new AppError("VALIDATION_ERROR", "Payment amount must be a finite number");
  }
  return Math.round(amount * 100);
}

/**
 * Verifies payment amount and currency against the authoritative server order
 * record, preventing tampered or currency-mismatched payment confirmation.
 */
export function assertValidPaymentAmountAndCurrency(params: {
  orderAmount: number;
  orderCurrency: string;
  receivedAmount?: number;
  receivedCurrency?: string;
}): PaymentAmountValidationResult {
  const parsedCurrency = paymentCurrencySchema.safeParse(params.orderCurrency);
  if (!parsedCurrency.success) {
    throw new AppError("VALIDATION_ERROR", "Order currency is not supported for payment processing");
  }

  const expectedMinor = toMinorUnits(Number(params.orderAmount));
  if (expectedMinor <= 0) {
    throw new AppError("VALIDATION_ERROR", "Order total must be greater than zero");
  }

  if (params.receivedCurrency !== undefined) {
    const receivedParsed = paymentCurrencySchema.safeParse(params.receivedCurrency);
    if (!receivedParsed.success || receivedParsed.data !== parsedCurrency.data) {
      throw new AppError(
        "CONFLICT",
        `Payment currency mismatch (expected ${parsedCurrency.data}, received ${params.receivedCurrency})`,
      );
    }
  }

  if (params.receivedAmount !== undefined) {
    const receivedMinor = toMinorUnits(Number(params.receivedAmount));
    if (receivedMinor <= 0 || receivedMinor !== expectedMinor) {
      throw new AppError(
        "CONFLICT",
        "Payment amount mismatch against persisted order total",
      );
    }
  }

  return {
    amountMinorUnits: expectedMinor,
    currency: parsedCurrency.data,
  };
}

export function mapProviderStatusToDbPaymentStatus(
  providerStatus: ProviderPaymentEventStatus,
): PaymentStatus {
  if (providerStatus === "cancelled") {
    return "failed";
  }
  return providerStatus;
}

export interface ComputedOrderPaymentUpdate {
  kind: "apply" | "idempotent_noop";
  nextPaymentStatus: PaymentStatus;
  nextOrderStatus: OrderStatus;
  note: string;
}

/**
 * Computes an atomic, constraint-safe status update for public.store_orders.
 * Enforces payment_status != 'paid' -> non-empty provider & reference, prevents
 * unsafe regressions, and avoids cancelling orders outside the stock-restoring RPC.
 */
export function resolveOrderPaymentTransition(params: {
  currentOrderStatus: OrderStatus;
  currentPaymentStatus: PaymentStatus;
  currentProvider: string | null;
  currentReference: string | null;
  incomingProvider: string;
  incomingReference: string;
  providerStatus: ProviderPaymentEventStatus;
}): ComputedOrderPaymentUpdate {
  const providerId = params.incomingProvider.trim();
  const reference = params.incomingReference.trim();

  if (!providerId || !reference) {
    throw new AppError(
      "VALIDATION_ERROR",
      "Verified payment provider and payment reference are required",
    );
  }

  const targetPaymentStatus = mapProviderStatusToDbPaymentStatus(params.providerStatus);

  // Idempotent duplicate delivery with the exact same state and verification reference
  if (params.currentPaymentStatus === targetPaymentStatus) {
    if (
      params.currentProvider === providerId &&
      params.currentReference === reference
    ) {
      return {
        kind: "idempotent_noop",
        nextPaymentStatus: params.currentPaymentStatus,
        nextOrderStatus: params.currentOrderStatus,
        note: "Duplicate event already reflected on this order.",
      };
    }

    if (params.currentPaymentStatus === "paid" || params.currentPaymentStatus === "refunded") {
      throw new AppError(
        "CONFLICT",
        "Order already has a verified payment settlement under a different reference",
      );
    }
  }

  const allowedTargets = ALLOWED_PAYMENT_TRANSITIONS[params.currentPaymentStatus];
  if (!allowedTargets.includes(targetPaymentStatus)) {
    throw new AppError(
      "CONFLICT",
      `Invalid payment status transition from ${params.currentPaymentStatus} to ${targetPaymentStatus}`,
    );
  }

  if (targetPaymentStatus === "paid" && params.currentOrderStatus === "cancelled") {
    throw new AppError(
      "CONFLICT",
      "Cannot mark a cancelled order as paid; initiate a provider refund instead",
    );
  }

  const nextOrderStatus: OrderStatus =
    targetPaymentStatus === "paid" && params.currentOrderStatus === "awaiting_payment"
      ? "confirmed"
      : params.currentOrderStatus;

  const note =
    params.providerStatus === "cancelled" && params.currentOrderStatus === "awaiting_payment"
      ? "Payment cancelled recorded as failed; merchant stock-restoring cancellation RPC remains isolated."
      : "Payment status synchronized.";

  return {
    kind: "apply",
    nextPaymentStatus: targetPaymentStatus,
    nextOrderStatus,
    note,
  };
}

export interface PaymentRetryPolicy {
  retryable: boolean;
  maxAttempts: number;
  backoffMs: readonly number[];
  reason: string;
}

/**
 * Classifies payment errors into transient network/gateway errors vs terminal
 * validation, authorization, or signature failures that must never be retried.
 */
export function classifyPaymentError(error: unknown): PaymentRetryPolicy {
  if (error instanceof AppError) {
    const nonRetryableCodes = new Set([
      "UNAUTHORIZED",
      "FORBIDDEN",
      "VALIDATION_ERROR",
      "CONFLICT",
      "NOT_FOUND",
    ]);
    if (nonRetryableCodes.has(error.code)) {
      return {
        retryable: false,
        maxAttempts: 1,
        backoffMs: [],
        reason: `Terminal payment error (${error.code})`,
      };
    }
  }

  return {
    retryable: true,
    maxAttempts: 3,
    backoffMs: [250, 750, 2000],
    reason: "Transient provider communication failure",
  };
}

export async function executeWithPaymentRetry<T>(
  operation: () => Promise<T>,
  options: {
    sleep?: (ms: number) => Promise<void>;
    maxAttempts?: number;
  } = {},
): Promise<T> {
  const maxAttempts = Math.max(1, Math.min(5, options.maxAttempts ?? 3));
  const sleep =
    options.sleep ?? ((ms: number) => new Promise((resolve) => setTimeout(resolve, ms)));

  let attempt = 0;
  let lastError: unknown;

  while (attempt < maxAttempts) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const classification = classifyPaymentError(error);
      attempt += 1;
      if (!classification.retryable || attempt >= maxAttempts) {
        throw error;
      }
      const delay = classification.backoffMs[attempt - 1] ?? 500;
      await sleep(delay);
    }
  }

  throw lastError;
}

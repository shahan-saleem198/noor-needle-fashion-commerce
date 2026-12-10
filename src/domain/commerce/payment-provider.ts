import type { PaymentStatus } from "./types";

/**
 * Future payment-provider contract. No provider is configured in this build.
 * Implementations must verify provider-originated events before any payment
 * status can change; checkout itself must never mark an order paid.
 */
export interface PaymentProviderAdapter {
  readonly providerId: string;
  createPaymentSession(input: {
    orderId: string;
    orderNumber: string;
    currency: string;
    amount: number;
    idempotencyKey: string;
  }): Promise<{ providerSessionId: string; redirectUrl: string }>;
  verifyPaymentEvent(request: Request): Promise<{
    providerReference: string;
    orderId: string;
    status: Extract<PaymentStatus, "paid" | "failed" | "refunded">;
  }>;
}

/** Null is intentional: online payments remain unavailable until a provider is configured. */
export const configuredPaymentProvider: PaymentProviderAdapter | null = null;

import type { PaymentStatus } from "./types";

export const PROVIDER_PAYMENT_EVENT_STATUSES = [
  "pending",
  "paid",
  "failed",
  "cancelled",
  "refunded",
] as const;
export type ProviderPaymentEventStatus = (typeof PROVIDER_PAYMENT_EVENT_STATUSES)[number];

export interface CreatePaymentSessionInput {
  tenantId?: string;
  orderId: string;
  orderNumber: string;
  currency: string;
  amount: number;
  customerEmail?: string;
  successUrl?: string;
  cancelUrl?: string;
  idempotencyKey: string;
}

export interface CreatePaymentSessionResult {
  providerSessionId: string;
  providerReference?: string;
  redirectUrl: string;
}

export interface VerifiedPaymentEvent {
  eventId?: string;
  eventType?: string;
  providerId?: string;
  providerReference: string;
  tenantId?: string;
  orderId: string;
  orderNumber?: string;
  currency?: string;
  amount?: number;
  status: ProviderPaymentEventStatus;
  occurredAt?: string;
}

/**
 * Replaceable payment-provider contract.
 * Implementations must verify cryptographic signatures on incoming webhook
 * requests before returning any VerifiedPaymentEvent; checkout itself must
 * never mark an order paid.
 */
export interface PaymentProviderAdapter {
  readonly providerId: string;
  readonly displayName?: string;
  readonly supportedCurrencies?: readonly string[];
  createPaymentSession(input: CreatePaymentSessionInput): Promise<CreatePaymentSessionResult>;
  verifyPaymentEvent(request: Request, rawBody?: string): Promise<VerifiedPaymentEvent>;
}

/** Null is intentional: online payments remain unavailable until a provider is configured. */
export const configuredPaymentProvider: PaymentProviderAdapter | null = null;

/**
 * Registry mapping for configured providers when one or more gateways are wired in.
 */
export type PaymentProviderRegistry = ReadonlyMap<string, PaymentProviderAdapter>;

export const configuredPaymentProviderRegistry: PaymentProviderRegistry = new Map<
  string,
  PaymentProviderAdapter
>();

export function resolvePaymentProvider(
  providerId: string,
  registry: PaymentProviderRegistry = configuredPaymentProviderRegistry,
  defaultProvider: PaymentProviderAdapter | null = configuredPaymentProvider,
): PaymentProviderAdapter | null {
  const normalized = providerId.trim().toLowerCase();
  if (!normalized) return null;
  const fromRegistry = registry.get(normalized);
  if (fromRegistry) return fromRegistry;
  if (defaultProvider && defaultProvider.providerId.toLowerCase() === normalized) {
    return defaultProvider;
  }
  return null;
}

export interface TenantPaymentConfigCapability {
  supported: false;
  blockedBy: string;
  reason: string;
}

export const TENANT_PAYMENT_CONFIG_CAPABILITY: TenantPaymentConfigCapability = {
  supported: false,
  blockedBy: "missing tenant_payment_configs table in migrations 0001–0007",
  reason:
    "Per-store gateway credentials require an approved database migration (for example encrypted provider account references per tenant) and remain disabled.",
};

export interface PaymentStatusPresentation {
  configured: boolean;
  label: string;
  description: string;
}

export function describePaymentStatus(
  status: PaymentStatus,
  provider: PaymentProviderAdapter | null = configuredPaymentProvider,
): PaymentStatusPresentation {
  switch (status) {
    case "paid":
      return {
        configured: Boolean(provider),
        label: "Payment verified",
        description: "Payment was verified by the connected payment provider.",
      };
    case "pending":
      return {
        configured: Boolean(provider),
        label: "Payment pending",
        description: "Payment authorization is pending provider confirmation.",
      };
    case "failed":
      return {
        configured: Boolean(provider),
        label: "Payment failed",
        description: "The payment attempt did not succeed; no charge was confirmed.",
      };
    case "refunded":
      return {
        configured: Boolean(provider),
        label: "Refunded",
        description: "Payment was refunded through the payment provider.",
      };
    case "not_configured":
    default:
      return {
        configured: Boolean(provider),
        label: "Payment not configured",
        description:
          "Online payment integration is not configured in this build. No payment has been taken or verified.",
      };
  }
}

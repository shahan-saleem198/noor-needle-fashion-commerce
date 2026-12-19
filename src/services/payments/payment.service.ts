import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  configuredPaymentProvider,
  configuredPaymentProviderRegistry,
  resolvePaymentProvider,
  type PaymentProviderAdapter,
  type PaymentProviderRegistry,
  type VerifiedPaymentEvent,
} from "@/domain/commerce/payment-provider";
import {
  assertValidPaymentAmountAndCurrency,
  executeWithPaymentRetry,
  paymentInitiationSchema,
  resolveOrderPaymentTransition,
} from "@/domain/commerce/payments";
import { uuidSchema } from "@/domain/commerce/schemas";
import type { OrderStatus, PaymentStatus } from "@/domain/commerce/types";
import { AppError } from "@/domain/common/errors";
import { CommerceService } from "@/services/commerce.service";
import {
  configuredEmailProvider,
  TransactionalEmailService,
  type EmailNotificationAdapter,
} from "@/services/notifications/email-provider";
import {
  defaultWebhookEventStore,
  type WebhookEventStore,
} from "@/services/payments/webhook-idempotency";
import { StorefrontService } from "@/services/storefront.service";

const MAX_WEBHOOK_BODY_BYTES = 256 * 1024;

export type InitiatePaymentOutcome =
  | {
      initiated: true;
      configured: true;
      providerId: string;
      providerSessionId: string;
      redirectUrl: string;
    }
  | {
      initiated: false;
      configured: false;
      reason: string;
    };

export interface WebhookProcessResult {
  received: true;
  providerId: string;
  eventId: string;
  duplicate: boolean;
  applied: boolean;
  orderId?: string;
  orderNumber?: string;
  paymentStatus?: PaymentStatus;
  orderStatus?: OrderStatus;
  emailDispatched: boolean;
  note: string;
}

interface ScopedStoreOrderRow {
  id: string;
  tenant_id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  currency: string;
  total_amount: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  payment_provider: string | null;
  payment_reference: string | null;
}

function formatAmount(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).format(Number(amount));
  } catch {
    return `${currency} ${Number(amount).toFixed(2)}`;
  }
}

function assertValidWebhookEvent(
  event: VerifiedPaymentEvent,
  expectedProviderId: string,
): asserts event is VerifiedPaymentEvent & { tenantId: string; eventId: string } {
  if (!event.tenantId || !uuidSchema.safeParse(event.tenantId).success) {
    throw new AppError("VALIDATION_ERROR", "Verified payment event is missing a valid tenantId");
  }
  if (!uuidSchema.safeParse(event.orderId).success) {
    throw new AppError("VALIDATION_ERROR", "Verified payment event is missing a valid orderId");
  }
  if (!event.providerReference || !event.providerReference.trim()) {
    throw new AppError("VALIDATION_ERROR", "Verified payment event is missing providerReference");
  }
  if (!event.eventId || !event.eventId.trim()) {
    throw new AppError("VALIDATION_ERROR", "Verified payment event is missing eventId");
  }
  if (event.providerId && event.providerId.toLowerCase() !== expectedProviderId.toLowerCase()) {
    throw new AppError("FORBIDDEN", "Payment event provider mismatch");
  }
}

export class PaymentService {
  /**
   * Initiates a checkout payment session strictly using server-persisted
   * order total, currency, and tenant ownership — never client amounts.
   */
  static async initiateOrderPayment(params: {
    supabase: SupabaseClient;
    tenantSlug: string;
    orderNumber: string;
    cartSessionToken: string;
    idempotencyKey?: string;
    appOrigin: string;
    provider?: PaymentProviderAdapter | null;
  }): Promise<InitiatePaymentOutcome> {
    const provider =
      params.provider !== undefined ? params.provider : configuredPaymentProvider;
    if (!provider) {
      return {
        initiated: false,
        configured: false,
        reason: "Online payment provider is not configured in this build.",
      };
    }

    const idempotencyKey = params.idempotencyKey ?? randomUUID();
    const parsedInput = paymentInitiationSchema.safeParse({
      tenantSlug: params.tenantSlug,
      orderNumber: params.orderNumber,
      idempotencyKey,
    });
    if (!parsedInput.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsedInput.error.issues[0]?.message ?? "Invalid payment initiation details",
      );
    }

    const store = await StorefrontService.resolveStore(params.supabase, parsedInput.data.tenantSlug);
    if (!store) {
      throw new AppError("NOT_FOUND", "Storefront is unavailable");
    }

    const order = await CommerceService.getCustomerOrder(
      params.supabase,
      store.slug,
      parsedInput.data.orderNumber,
      params.cartSessionToken,
    );
    if (!order) {
      throw new AppError("NOT_FOUND", "Order not found for your session");
    }

    if (order.status === "cancelled" || order.payment_status === "paid" || order.payment_status === "refunded") {
      throw new AppError("CONFLICT", "This order is not eligible for payment initiation");
    }

    const validated = assertValidPaymentAmountAndCurrency({
      orderAmount: order.total,
      orderCurrency: order.currency,
    });

    if (
      provider.supportedCurrencies &&
      provider.supportedCurrencies.length > 0 &&
      !provider.supportedCurrencies.includes(validated.currency)
    ) {
      throw new AppError(
        "VALIDATION_ERROR",
        `Provider ${provider.providerId} does not support ${validated.currency}`,
      );
    }

    const cleanOrigin = params.appOrigin.replace(/\/$/, "");
    const receiptPath = `/store/${store.slug}/orders/${order.order_number}`;

    const session = await executeWithPaymentRetry(() =>
      provider.createPaymentSession({
        tenantId: store.id,
        orderId: order.id,
        orderNumber: order.order_number,
        currency: validated.currency,
        amount: order.total,
        customerEmail: order.customer_email,
        successUrl: `${cleanOrigin}${receiptPath}?payment=returned`,
        cancelUrl: `${cleanOrigin}${receiptPath}?payment=cancelled`,
        idempotencyKey: parsedInput.data.idempotencyKey,
      }),
    );

    return {
      initiated: true,
      configured: true,
      providerId: provider.providerId,
      providerSessionId: session.providerSessionId,
      redirectUrl: session.redirectUrl,
    };
  }

  /**
   * Verifies incoming payment provider webhooks cryptographically, enforces
   * duplicate event protection and amount/currency/tenant checks, and updates
   * `store_orders` atomically via optimistic concurrency control.
   */
  static async processWebhookRequest(params: {
    request: Request;
    providerId: string;
    providers?: PaymentProviderRegistry;
    defaultProvider?: PaymentProviderAdapter | null;
    webhookStore?: WebhookEventStore;
    adminClientFactory?: () => SupabaseClient;
    emailProvider?: EmailNotificationAdapter | null;
  }): Promise<WebhookProcessResult> {
    const providerRegistry = params.providers ?? configuredPaymentProviderRegistry;
    const defaultProvider =
      params.defaultProvider !== undefined ? params.defaultProvider : configuredPaymentProvider;
    const provider = resolvePaymentProvider(
      params.providerId,
      providerRegistry,
      defaultProvider,
    );

    if (!provider) {
      throw new AppError(
        "INTERNAL_ERROR",
        "No active payment webhook provider is configured for this route",
        503,
      );
    }

    const contentLengthHeader = params.request.headers.get("content-length");
    if (contentLengthHeader) {
      const length = Number.parseInt(contentLengthHeader, 10);
      if (Number.isFinite(length) && length > MAX_WEBHOOK_BODY_BYTES) {
        throw new AppError("VALIDATION_ERROR", "Webhook payload exceeds maximum allowed size");
      }
    }

    const rawBody = await params.request.text();
    if (Buffer.byteLength(rawBody, "utf8") > MAX_WEBHOOK_BODY_BYTES) {
      throw new AppError("VALIDATION_ERROR", "Webhook payload exceeds maximum allowed size");
    }

    const event = await provider.verifyPaymentEvent(params.request, rawBody);
    assertValidWebhookEvent(event, provider.providerId);

    const webhookStore = params.webhookStore ?? defaultWebhookEventStore;
    const acquisition = await webhookStore.tryAcquire(provider.providerId, event.eventId);
    if (acquisition !== "acquired") {
      return {
        received: true,
        providerId: provider.providerId,
        eventId: event.eventId,
        duplicate: true,
        applied: false,
        orderId: event.orderId,
        emailDispatched: false,
        note: "Duplicate webhook event safely ignored.",
      };
    }

    const getAdminClient = params.adminClientFactory;
    if (!getAdminClient) {
      await webhookStore.release(provider.providerId, event.eventId);
      throw new AppError(
        "INTERNAL_ERROR",
        "Privileged webhook persistence client is not configured",
      );
    }
    const emailProvider =
      params.emailProvider !== undefined ? params.emailProvider : configuredEmailProvider;

    try {
      const adminSupabase = getAdminClient();

      // Strictly scope lookup by both tenant_id and order_id to prevent cross-tenant tampering
      const { data: orderData, error: orderError } = await adminSupabase
        .from("store_orders")
        .select(
          "id, tenant_id, order_number, customer_name, customer_email, currency, total_amount, status, payment_status, payment_provider, payment_reference",
        )
        .eq("id", event.orderId)
        .eq("tenant_id", event.tenantId)
        .maybeSingle();

      if (orderError) {
        throw new AppError("INTERNAL_ERROR", "Failed to verify order ownership for webhook");
      }
      if (!orderData) {
        throw new AppError("NOT_FOUND", "Order does not exist in the specified tenant scope");
      }

      const order = orderData as ScopedStoreOrderRow;
      assertValidPaymentAmountAndCurrency({
        orderAmount: order.total_amount,
        orderCurrency: order.currency,
        receivedAmount: event.amount,
        receivedCurrency: event.currency,
      });

      const transition = resolveOrderPaymentTransition({
        currentOrderStatus: order.status,
        currentPaymentStatus: order.payment_status,
        currentProvider: order.payment_provider,
        currentReference: order.payment_reference,
        incomingProvider: provider.providerId,
        incomingReference: event.providerReference,
        providerStatus: event.status,
      });

      if (transition.kind === "idempotent_noop") {
        await webhookStore.markCompleted(provider.providerId, event.eventId);
        return {
          received: true,
          providerId: provider.providerId,
          eventId: event.eventId,
          duplicate: true,
          applied: false,
          orderId: order.id,
          orderNumber: order.order_number,
          paymentStatus: order.payment_status,
          orderStatus: order.status,
          emailDispatched: false,
          note: transition.note,
        };
      }

      const { data: updatedRow, error: updateError } = await adminSupabase
        .from("store_orders")
        .update({
          payment_status: transition.nextPaymentStatus,
          status: transition.nextOrderStatus,
          payment_provider: provider.providerId,
          payment_reference: event.providerReference.trim(),
        })
        .eq("id", order.id)
        .eq("tenant_id", order.tenant_id)
        .eq("payment_status", order.payment_status)
        .select("id, order_number, status, payment_status")
        .maybeSingle();

      if (updateError) {
        throw new AppError("INTERNAL_ERROR", "Failed to persist verified payment update");
      }
      if (!updatedRow) {
        throw new AppError(
          "CONFLICT",
          "Order payment status changed concurrently; retry or inspect order state",
        );
      }

      await webhookStore.markCompleted(provider.providerId, event.eventId);

      let emailDispatched = false;
      if (transition.nextPaymentStatus === "paid") {
        const emailResult = await TransactionalEmailService.sendPaymentConfirmation(
          {
            to: order.customer_email,
            storeName: "SHAHCART Store",
            orderNumber: order.order_number,
            amountFormatted: formatAmount(order.total_amount, order.currency),
            receiptPath: `/orders/${order.order_number}`,
          },
          emailProvider,
        );
        emailDispatched = emailResult.sent;
      } else if (transition.nextPaymentStatus === "failed") {
        const emailResult = await TransactionalEmailService.sendPaymentFailure(
          {
            to: order.customer_email,
            storeName: "SHAHCART Store",
            orderNumber: order.order_number,
            reason: transition.note,
            receiptPath: `/orders/${order.order_number}`,
          },
          emailProvider,
        );
        emailDispatched = emailResult.sent;
      }

      return {
        received: true,
        providerId: provider.providerId,
        eventId: event.eventId,
        duplicate: false,
        applied: true,
        orderId: updatedRow.id as string,
        orderNumber: updatedRow.order_number as string,
        paymentStatus: updatedRow.payment_status as PaymentStatus,
        orderStatus: updatedRow.status as OrderStatus,
        emailDispatched,
        note: transition.note,
      };
    } catch (error) {
      await webhookStore.release(provider.providerId, event.eventId);
      throw error;
    }
  }
}

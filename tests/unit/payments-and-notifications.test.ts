import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  configuredPaymentProvider,
  describePaymentStatus,
  resolvePaymentProvider,
  type PaymentProviderAdapter,
} from "@/domain/commerce/payment-provider";
import {
  assertValidPaymentAmountAndCurrency,
  classifyPaymentError,
  executeWithPaymentRetry,
  resolveOrderPaymentTransition,
} from "@/domain/commerce/payments";
import { AppError } from "@/domain/common/errors";
import {
  buildSignedWebhookHeader,
  verifyHmacWebhookSignature,
} from "@/lib/payments/webhook-signature";
import {
  configuredEmailProvider,
  getEmailNotificationStatus,
  TransactionalEmailService,
  type EmailNotificationAdapter,
} from "@/services/notifications/email-provider";
import { PaymentService } from "@/services/payments/payment.service";
import { InProcessWebhookEventStore } from "@/services/payments/webhook-idempotency";

const TENANT_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const TENANT_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const ORDER_1 = "11111111-1111-4111-8111-111111111111";
const IDEM_KEY = "22222222-2222-4222-8222-222222222222";
const CART_TOKEN = "a".repeat(44);
const WEBHOOK_SECRET = "whsec_test_signing_secret_at_least_32_bytes_long";

function createHmacTestProvider(): PaymentProviderAdapter {
  return {
    providerId: "mockpay",
    supportedCurrencies: ["PKR", "USD"],
    async createPaymentSession(input) {
      return {
        providerSessionId: `sess_${input.orderNumber}`,
        providerReference: `ref_${input.orderNumber}`,
        redirectUrl: `https://checkout.mockpay.test/session/${input.orderNumber}`,
      };
    },
    async verifyPaymentEvent(request, rawBody) {
      const bodyText = rawBody ?? (await request.text());
      verifyHmacWebhookSignature({
        rawBody: bodyText,
        signatureHeader: request.headers.get("x-shahcart-signature"),
        secret: WEBHOOK_SECRET,
        nowSeconds: 1765000000,
      });
      return JSON.parse(bodyText);
    },
  };
}

describe("Milestone 8: Payments & Notification Integrations", () => {
  describe("Payment amount & currency validation", () => {
    it("accepts matching minor-unit totals and supported currencies including PKR", () => {
      expect(
        assertValidPaymentAmountAndCurrency({
          orderAmount: 14500.5,
          orderCurrency: "pkr",
          receivedAmount: 14500.5,
          receivedCurrency: "PKR",
        }),
      ).toEqual({
        amountMinorUnits: 1450050,
        currency: "PKR",
      });
    });

    it("rejects mismatched amounts, zero totals, unsupported currencies, and currency tampering", () => {
      expect(() =>
        assertValidPaymentAmountAndCurrency({
          orderAmount: 100,
          orderCurrency: "USD",
          receivedAmount: 99.99,
          receivedCurrency: "USD",
        }),
      ).toThrowError(/mismatch/i);

      expect(() =>
        assertValidPaymentAmountAndCurrency({
          orderAmount: 0,
          orderCurrency: "USD",
        }),
      ).toThrowError(/greater than zero/i);

      expect(() =>
        assertValidPaymentAmountAndCurrency({
          orderAmount: 100,
          orderCurrency: "XYZ",
        }),
      ).toThrowError(/not supported/i);

      expect(() =>
        assertValidPaymentAmountAndCurrency({
          orderAmount: 100,
          orderCurrency: "USD",
          receivedAmount: 100,
          receivedCurrency: "PKR",
        }),
      ).toThrowError(/currency mismatch/i);
    });
  });

  describe("Payment status transitions & retry policy", () => {
    it("enforces valid payment lifecycle transitions and advances awaiting_payment -> confirmed on paid", () => {
      expect(
        resolveOrderPaymentTransition({
          currentOrderStatus: "awaiting_payment",
          currentPaymentStatus: "pending",
          currentProvider: "mockpay",
          currentReference: "ref_1",
          incomingProvider: "mockpay",
          incomingReference: "ref_1",
          providerStatus: "paid",
        }),
      ).toEqual({
        kind: "apply",
        nextPaymentStatus: "paid",
        nextOrderStatus: "confirmed",
        note: "Payment status synchronized.",
      });

      expect(
        resolveOrderPaymentTransition({
          currentOrderStatus: "confirmed",
          currentPaymentStatus: "paid",
          currentProvider: "mockpay",
          currentReference: "ref_1",
          incomingProvider: "mockpay",
          incomingReference: "ref_1",
          providerStatus: "refunded",
        }),
      ).toMatchObject({
        kind: "apply",
        nextPaymentStatus: "refunded",
        nextOrderStatus: "confirmed",
      });

      // Duplicate identical state+reference becomes safe idempotent noop
      expect(
        resolveOrderPaymentTransition({
          currentOrderStatus: "confirmed",
          currentPaymentStatus: "paid",
          currentProvider: "mockpay",
          currentReference: "ref_1",
          incomingProvider: "mockpay",
          incomingReference: "ref_1",
          providerStatus: "paid",
        }),
      ).toMatchObject({ kind: "idempotent_noop" });

      // Cannot overwrite paid with a different reference or pay a refunded order
      expect(() =>
        resolveOrderPaymentTransition({
          currentOrderStatus: "confirmed",
          currentPaymentStatus: "paid",
          currentProvider: "mockpay",
          currentReference: "ref_1",
          incomingProvider: "mockpay",
          incomingReference: "ref_other",
          providerStatus: "paid",
        }),
      ).toThrowError(/different reference/i);

      expect(() =>
        resolveOrderPaymentTransition({
          currentOrderStatus: "confirmed",
          currentPaymentStatus: "refunded",
          currentProvider: "mockpay",
          currentReference: "ref_1",
          incomingProvider: "mockpay",
          incomingReference: "ref_2",
          providerStatus: "paid",
        }),
      ).toThrowError(/Invalid payment status transition/i);
    });

    it("retries transient transport errors and stops immediately on terminal security/validation AppErrors", async () => {
      expect(classifyPaymentError(new AppError("UNAUTHORIZED", "bad sig")).retryable).toBe(false);
      expect(classifyPaymentError(new Error("ECONNRESET")).retryable).toBe(true);

      let attempts = 0;
      const value = await executeWithPaymentRetry(
        async () => {
          attempts += 1;
          if (attempts < 3) {
            throw new Error("gateway timeout");
          }
          return "ok";
        },
        { sleep: async () => undefined, maxAttempts: 3 },
      );
      expect(value).toBe("ok");
      expect(attempts).toBe(3);

      let securityAttempts = 0;
      await expect(
        executeWithPaymentRetry(
          async () => {
            securityAttempts += 1;
            throw new AppError("FORBIDDEN", "tampered");
          },
          { sleep: async () => undefined, maxAttempts: 3 },
        ),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(securityAttempts).toBe(1);
    });
  });

  describe("Webhook cryptographic signature verification", () => {
    it("verifies signed payloads and rejects missing, malformed, tampered, or expired timestamps", () => {
      const now = 1765000000;
      const body = JSON.stringify({ eventId: "evt_1", amount: 500 });
      const header = buildSignedWebhookHeader(body, WEBHOOK_SECRET, now - 10);

      expect(
        verifyHmacWebhookSignature({
          rawBody: body,
          signatureHeader: header,
          secret: WEBHOOK_SECRET,
          nowSeconds: now,
        }),
      ).toEqual({ timestamp: now - 10 });

      expect(() =>
        verifyHmacWebhookSignature({
          rawBody: body,
          signatureHeader: null,
          secret: WEBHOOK_SECRET,
          nowSeconds: now,
        }),
      ).toThrowError(/Missing webhook signature/i);

      expect(() =>
        verifyHmacWebhookSignature({
          rawBody: JSON.stringify({ eventId: "evt_1", amount: 1 }),
          signatureHeader: header,
          secret: WEBHOOK_SECRET,
          nowSeconds: now,
        }),
      ).toThrowError(/Invalid webhook signature/i);

      const expiredHeader = buildSignedWebhookHeader(body, WEBHOOK_SECRET, now - 600);
      expect(() =>
        verifyHmacWebhookSignature({
          rawBody: body,
          signatureHeader: expiredHeader,
          secret: WEBHOOK_SECRET,
          nowSeconds: now,
        }),
      ).toThrowError(/outside the allowed window/i);
    });
  });

  describe("Provider adapter initiation, webhook idempotency & tenant isolation", () => {
    it("initiates payment using server-persisted order values and returns not configured cleanly when null", async () => {
      expect(configuredPaymentProvider).toBeNull();
      expect(describePaymentStatus("not_configured").configured).toBe(false);

      const unconfigured = await PaymentService.initiateOrderPayment({
        supabase: {} as SupabaseClient,
        tenantSlug: "noor-needle",
        orderNumber: "AF-0123456789ABCDEF",
        cartSessionToken: CART_TOKEN,
        appOrigin: "https://shahcart.test",
      });
      expect(unconfigured).toMatchObject({ initiated: false, configured: false });

      const provider = createHmacTestProvider();
      const sessionSpy = vi.spyOn(provider, "createPaymentSession");
      const mockSupabase = {
        rpc: vi.fn(async (fnName: string) => {
          if (fnName === "get_public_store_by_slug") {
            return {
              data: {
                id: TENANT_A,
                slug: "noor-needle",
                name: "Noor & Needle",
                currency: "PKR",
              },
              error: null,
            };
          }
          if (fnName === "get_public_store_order") {
            return {
              data: {
                id: ORDER_1,
                order_number: "AF-0123456789ABCDEF",
                status: "awaiting_payment",
                payment_status: "not_configured",
                total: 8500,
                currency: "PKR",
                subtotal: 8500,
                created_at: "2026-12-13T10:00:00Z",
                customer_name: "Ayesha",
                customer_email: "ayesha@example.test",
                customer_phone: "+923001234567",
                address_line1: "12 Clifton",
                address_line2: "",
                city: "Karachi",
                region: "SD",
                postal_code: "75500",
                country_code: "PK",
                items: [
                  {
                    product_name: "Silk Kurta",
                    sku: "SK-01",
                    unit_price: 8500,
                    quantity: 1,
                    line_total: 8500,
                  },
                ],
              },
              error: null,
            };
          }
          return { data: null, error: null };
        }),
        from: () => {
          const chain: Record<string, unknown> = {
            select: () => chain,
            eq: () => chain,
            maybeSingle: async () => ({
              data: {
                id: TENANT_A,
                slug: "noor-needle",
                name: "Noor & Needle",
                status: "active",
                currency: "PKR",
                theme_config: {},
              },
              error: null,
            }),
          };
          return chain;
        },
      } as unknown as SupabaseClient;

      const initiated = await PaymentService.initiateOrderPayment({
        supabase: mockSupabase,
        tenantSlug: "noor-needle",
        orderNumber: "AF-0123456789ABCDEF",
        cartSessionToken: CART_TOKEN,
        idempotencyKey: IDEM_KEY,
        appOrigin: "https://shahcart.test",
        provider,
      });

      expect(initiated).toMatchObject({
        initiated: true,
        configured: true,
        providerId: "mockpay",
      });
      expect(sessionSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: TENANT_A,
          orderId: ORDER_1,
          currency: "PKR",
          amount: 8500,
          idempotencyKey: IDEM_KEY,
        }),
      );
    });

    it("processes signed webhooks idempotently, rejects wrong-tenant orders, and dispatches confirmation emails only with a live adapter", async () => {
      const provider = createHmacTestProvider();
      const registry = new Map<string, PaymentProviderAdapter>([["mockpay", provider]]);
      const webhookStore = new InProcessWebhookEventStore();
      const sendTransactionalEmail = vi.fn(async () => ({ messageId: "msg_123" }));
      const emailAdapter: EmailNotificationAdapter = {
        providerId: "resend-mock",
        sendOrderConfirmation: async () => ({ messageId: "msg_order" }),
        sendTransactionalEmail,
      };

      const orderRow = {
        id: ORDER_1,
        tenant_id: TENANT_A,
        order_number: "AF-0123456789ABCDEF",
        customer_name: "Ayesha",
        customer_email: "ayesha@example.test",
        currency: "PKR",
        total_amount: 8500,
        status: "awaiting_payment",
        payment_status: "pending",
        payment_provider: "mockpay",
        payment_reference: "pi_001",
      };

      const eqHistory: Array<[string, unknown]> = [];
      const mockAdminClient = {
        from: () => {
          let isUpdate = false;
          const chain: Record<string, unknown> = {
            select: () => chain,
            update: () => {
              isUpdate = true;
              return chain;
            },
            eq: (col: string, val: unknown) => {
              eqHistory.push([col, val]);
              return chain;
            },
            maybeSingle: async () => {
              const requestedTenant = eqHistory.find(([k]) => k === "tenant_id")?.[1];
              if (requestedTenant !== TENANT_A) {
                return { data: null, error: null };
              }
              if (isUpdate) {
                return {
                  data: {
                    id: ORDER_1,
                    order_number: "AF-0123456789ABCDEF",
                    status: "confirmed",
                    payment_status: "paid",
                  },
                  error: null,
                };
              }
              return { data: orderRow, error: null };
            },
          };
          return chain;
        },
      } as unknown as SupabaseClient;

      const payload = {
        eventId: "evt_paid_100",
        eventType: "payment.succeeded",
        providerId: "mockpay",
        providerReference: "pi_001",
        tenantId: TENANT_A,
        orderId: ORDER_1,
        currency: "PKR",
        amount: 8500,
        status: "paid",
        occurredAt: "2026-12-13T15:00:00Z",
      };
      const rawBody = JSON.stringify(payload);
      const signature = buildSignedWebhookHeader(rawBody, WEBHOOK_SECRET, 1765000000);

      const first = await PaymentService.processWebhookRequest({
        request: new Request("https://shahcart.test/api/webhooks/payments/mockpay", {
          method: "POST",
          headers: { "x-shahcart-signature": signature },
          body: rawBody,
        }),
        providerId: "mockpay",
        providers: registry,
        webhookStore,
        adminClientFactory: () => mockAdminClient,
        emailProvider: emailAdapter,
      });

      expect(first.applied).toBe(true);
      expect(first.duplicate).toBe(false);
      expect(first.paymentStatus).toBe("paid");
      expect(first.orderStatus).toBe("confirmed");
      expect(first.emailDispatched).toBe(true);
      expect(sendTransactionalEmail).toHaveBeenCalledTimes(1);

      // Duplicate delivery with same eventId must be ignored without re-updating or re-emailing
      const second = await PaymentService.processWebhookRequest({
        request: new Request("https://shahcart.test/api/webhooks/payments/mockpay", {
          method: "POST",
          headers: { "x-shahcart-signature": signature },
          body: rawBody,
        }),
        providerId: "mockpay",
        providers: registry,
        webhookStore,
        adminClientFactory: () => mockAdminClient,
        emailProvider: emailAdapter,
      });

      expect(second.duplicate).toBe(true);
      expect(second.applied).toBe(false);
      expect(sendTransactionalEmail).toHaveBeenCalledTimes(1);

      // Cross-tenant order event must fail closed as NOT_FOUND
      eqHistory.length = 0;
      const crossTenantBody = JSON.stringify({
        ...payload,
        eventId: "evt_cross_tenant",
        tenantId: TENANT_B,
      });
      await expect(
        PaymentService.processWebhookRequest({
          request: new Request("https://shahcart.test/api/webhooks/payments/mockpay", {
            method: "POST",
            headers: {
              "x-shahcart-signature": buildSignedWebhookHeader(
                crossTenantBody,
                WEBHOOK_SECRET,
                1765000000,
              ),
            },
            body: crossTenantBody,
          }),
          providerId: "mockpay",
          providers: registry,
          webhookStore,
          adminClientFactory: () => mockAdminClient,
          emailProvider: emailAdapter,
        }),
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("fails closed with 503 when calling resolvePaymentProvider or webhook processing without a configured provider", async () => {
      expect(resolvePaymentProvider("stripe")).toBeNull();

      await expect(
        PaymentService.processWebhookRequest({
          request: new Request("https://shahcart.test/api/webhooks/payments/stripe", {
            method: "POST",
            body: "{}",
          }),
          providerId: "stripe",
        }),
      ).rejects.toMatchObject({ statusCode: 503 });
    });
  });

  describe("Transactional email adapters & honest missing-provider behavior", () => {
    it("never claims emails are sent when configuredEmailProvider is null or fails", async () => {
      expect(configuredEmailProvider).toBeNull();
      expect(getEmailNotificationStatus().configured).toBe(false);

      const res1 = await TransactionalEmailService.sendOrderConfirmation({
        to: "customer@example.test",
        storeName: "Noor & Needle",
        orderNumber: "AF-0123456789ABCDEF",
        receiptPath: "/store/noor-needle/orders/AF-0123456789ABCDEF",
      });
      expect(res1.sent).toBe(false);
      expect(res1.configured).toBe(false);

      const res2 = await TransactionalEmailService.sendPaymentConfirmation({
        to: "customer@example.test",
        storeName: "Noor & Needle",
        orderNumber: "AF-0123456789ABCDEF",
        amountFormatted: "PKR 8,500",
        receiptPath: "/store/noor-needle/orders/AF-0123456789ABCDEF",
      });
      expect(res2.sent).toBe(false);

      const failingProvider: EmailNotificationAdapter = {
        providerId: "broken-smtp",
        sendOrderConfirmation: async () => {
          throw new Error("SMTP 500");
        },
        sendTransactionalEmail: async () => {
          throw new Error("SMTP 500");
        },
      };

      const res3 = await TransactionalEmailService.sendPaymentFailure(
        {
          to: "customer@example.test",
          storeName: "Noor & Needle",
          orderNumber: "AF-0123456789ABCDEF",
          reason: "Card declined",
          receiptPath: "/store/noor-needle/orders/AF-0123456789ABCDEF",
        },
        failingProvider,
      );
      expect(res3.sent).toBe(false);
      expect(res3.configured).toBe(true);
    });

    it("dispatches all transactional email templates cleanly when a verified adapter confirms delivery", async () => {
      const spy = vi.fn(async () => ({ messageId: "msg_verified_01" }));
      const workingProvider: EmailNotificationAdapter = {
        providerId: "resend",
        sendOrderConfirmation: async () => ({ messageId: "msg_legacy" }),
        sendTransactionalEmail: spy,
      };

      const resetRes = await TransactionalEmailService.sendPasswordResetNotice(
        { to: "user@example.test", resetUrl: "https://shahcart.test/reset-password" },
        workingProvider,
      );
      const vendorRes = await TransactionalEmailService.sendVendorNewOrderAlert(
        {
          to: "vendor@example.test",
          storeName: "Noor & Needle",
          orderNumber: "AF-0123456789ABCDEF",
          amountFormatted: "PKR 8,500",
        },
        workingProvider,
      );

      expect(resetRes).toMatchObject({ sent: true, messageId: "msg_verified_01" });
      expect(vendorRes).toMatchObject({ sent: true, messageId: "msg_verified_01" });
      expect(spy).toHaveBeenCalledTimes(2);
    });
  });
});

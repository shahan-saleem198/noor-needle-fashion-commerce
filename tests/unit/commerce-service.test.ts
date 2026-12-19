import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { describePaymentStatus } from "@/domain/commerce/payment-provider";
import { cartQuantitySchema, checkoutInputSchema } from "@/domain/commerce/schemas";
import { CommerceService } from "@/services/commerce.service";
import { getEmailNotificationStatus } from "@/services/notifications/email-provider";

const token = "a".repeat(43);
const tenantId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const orderId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const idempotencyKey = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const validCheckout = {
  customer_name: "Sam Customer",
  customer_phone: "+1 555 010 1234",
  customer_email: "sam@example.test",
  address_line1: "10 Market Street",
  address_line2: "Suite 4",
  city: "Example City",
  region: "CA",
  postal_code: "90210",
  country_code: "us",
};

function mockRpc(data: unknown = {
  id: orderId,
  order_number: "AF-0123456789ABCDEF",
  status: "awaiting_payment",
  payment_status: "not_configured",
  total: 95.5,
}) {
  const rpc = vi.fn(async () => ({ data, error: null }));
  return { supabase: { rpc } as unknown as SupabaseClient, rpc };
}

describe("commerce validation and server-side order boundary", () => {
  it("accepts bounded integer cart quantities and rejects zero, fractional, and excessive values", () => {
    expect(cartQuantitySchema.parse("2")).toBe(2);
    expect(cartQuantitySchema.safeParse(0).success).toBe(false);
    expect(cartQuantitySchema.safeParse(1.5).success).toBe(false);
    expect(cartQuantitySchema.safeParse(100).success).toBe(false);
  });

  it("validates customer contact and delivery fields on the server", () => {
    expect(checkoutInputSchema.parse(validCheckout).country_code).toBe("US");
    expect(checkoutInputSchema.safeParse({ ...validCheckout, customer_email: "not-an-email" }).success).toBe(false);
    expect(checkoutInputSchema.safeParse({ ...validCheckout, address_line1: " " }).success).toBe(false);
    expect(checkoutInputSchema.safeParse({ ...validCheckout, country_code: "USA" }).success).toBe(false);
  });

  it("creates an order using only customer fields and an idempotency key, never browser prices or totals", async () => {
    const mock = mockRpc();
    const result = await CommerceService.createOrder(
      mock.supabase,
      "atelier-label",
      token,
      idempotencyKey,
      validCheckout,
    );

    expect(result.order_number).toBe("AF-0123456789ABCDEF");
    expect(mock.rpc).toHaveBeenCalledTimes(1);
    const [functionName, args] = mock.rpc.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(functionName).toBe("create_public_store_order");
    expect(args).toMatchObject({ p_slug: "atelier-label", p_session_token: token, p_idempotency_key: idempotencyKey });
    expect(Object.keys(args).some((key) => /total|price|amount/i.test(key))).toBe(false);
  });

  it("rejects invalid tenant slugs and customer inputs before calling the RPC", async () => {
    const mock = mockRpc();
    await expect(CommerceService.createOrder(mock.supabase, "bad--slug", token, idempotencyKey, validCheckout)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(CommerceService.createOrder(mock.supabase, "atelier-label", token, idempotencyKey, { ...validCheckout, customer_email: "bad" })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(mock.rpc).not.toHaveBeenCalled();
  });

  it("uses tenant-scoped RPC inputs for anonymous cart access", async () => {
    const cart = { items: [], item_count: 0, subtotal: 0, can_checkout: false };
    const rpc = vi.fn(async () => ({ data: cart, error: null }));
    const supabase = { rpc } as unknown as SupabaseClient;
    await CommerceService.getCart(supabase, "atelier-label", token);
    expect(rpc).toHaveBeenCalledWith("get_public_store_cart", { p_slug: "atelier-label", p_session_token: token });
  });

  it("validates input types through the canonical checkout schema", () => {
    expect(checkoutInputSchema.safeParse(validCheckout).success).toBe(true);
    expect(checkoutInputSchema.safeParse({ ...validCheckout, customer_phone: "x" }).success).toBe(false);
  });

  it("queries exact tenant-scoped order counts and recent orders for dashboard overview", async () => {
    const calls: Array<{ filters: Array<[string, unknown]>; inFilters: Array<[string, unknown[]]>; limit?: number }> = [];
    const from = vi.fn(() => {
      const state: { filters: Array<[string, unknown]>; inFilters: Array<[string, unknown[]]>; limit?: number; countMode?: boolean } = {
        filters: [],
        inFilters: [],
      };
      calls.push(state);
      const builder: Record<string, unknown> = {};
      builder.select = vi.fn((_cols: string, opts?: { count?: string; head?: boolean }) => {
        state.countMode = Boolean(opts?.head);
        return builder;
      });
      builder.eq = vi.fn((col: string, val: unknown) => {
        state.filters.push([col, val]);
        return builder;
      });
      builder.in = vi.fn((col: string, vals: unknown[]) => {
        state.inFilters.push([col, vals]);
        return builder;
      });
      builder.order = vi.fn(() => builder);
      builder.limit = vi.fn((n: number) => {
        state.limit = n;
        return builder;
      });
      builder.then = (resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) => {
        const statuses = state.inFilters[0]?.[1];
        const response = state.countMode
          ? {
              count: !statuses
                ? 10
                : statuses.includes("awaiting_payment")
                  ? 3
                  : statuses.includes("processing")
                    ? 4
                    : statuses.includes("delivered")
                      ? 2
                      : 1,
              error: null,
            }
          : { data: [], error: null };
        return Promise.resolve(response).then(resolve, reject);
      };
      return builder;
    });

    const supabase = { from } as unknown as SupabaseClient;
    const overview = await CommerceService.getMerchantOrderOverview(supabase, tenantId);

    expect(overview).toEqual({
      total: 10,
      pending: 3,
      processing: 4,
      completed: 2,
      cancelled: 1,
      recentOrders: [],
    });
    expect(from).toHaveBeenCalledTimes(6);
    expect(from).toHaveBeenCalledWith("store_orders");
    for (const call of calls) {
      expect(call.filters).toContainEqual(["tenant_id", tenantId]);
    }
    expect(calls[5]?.limit).toBe(5);
  });

  it("rejects unsupported delivery country codes and allows Pakistan (PK)", () => {
    expect(checkoutInputSchema.parse({ ...validCheckout, country_code: "pk" }).country_code).toBe("PK");
    expect(checkoutInputSchema.safeParse({ ...validCheckout, country_code: "ZZ" }).success).toBe(false);
  });

  it("clears cart items through bearer-token-checked remove RPC calls and returns empty summary", async () => {
    const productId1 = "11111111-1111-4111-8111-111111111111";
    const populated = {
      items: [
        {
          product_id: productId1,
          product_slug: "silk-kurta",
          name: "Silk Kurta",
          sku: "SK-1",
          unit_price: 120,
          quantity: 2,
          line_total: 240,
          inventory_quantity: 5,
          available: true,
        },
      ],
      item_count: 2,
      subtotal: 240,
      can_checkout: true,
    };
    const empty = { items: [], item_count: 0, subtotal: 0, can_checkout: false };
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: populated, error: null })
      .mockResolvedValueOnce({ data: empty, error: null })
      .mockResolvedValueOnce({ data: empty, error: null });

    const cleared = await CommerceService.clearCart(
      { rpc } as unknown as SupabaseClient,
      "noor-needle",
      token,
    );
    expect(cleared).toEqual(empty);
    expect(rpc).toHaveBeenNthCalledWith(2, "remove_public_store_cart_item", {
      p_slug: "noor-needle",
      p_session_token: token,
      p_product_id: productId1,
    });
  });

  it("returns null for unverified guest receipt lookups and keeps payment/email honest", async () => {
    const rpc = vi.fn(async () => ({ data: null, error: null }));
    await expect(
      CommerceService.getCustomerOrder(
        { rpc } as unknown as SupabaseClient,
        "noor-needle",
        "AF-0123456789ABCDEF",
        token,
      ),
    ).resolves.toBeNull();

    expect(describePaymentStatus("not_configured").configured).toBe(false);
    expect(describePaymentStatus("not_configured").label).toBe("Payment not configured");
    expect(describePaymentStatus("paid").label).toBe("Payment verified");
    expect(getEmailNotificationStatus().configured).toBe(false);
  });
});

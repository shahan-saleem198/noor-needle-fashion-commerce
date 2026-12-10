import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { cartQuantitySchema, checkoutInputSchema } from "@/domain/commerce/schemas";
import { CommerceService } from "@/services/commerce.service";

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
});

import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { CommerceService } from "@/services/commerce.service";

const storeSlug = "atelier-label";
const sessionToken = "a".repeat(43);
const productId = "11111111-1111-4111-8111-111111111111";
const idempotencyKey = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const orderNumber = "AF-0123456789ABCDEF";

const checkoutFields = {
  customer_name: "Sam Customer",
  customer_phone: "+1 555 010 1234",
  customer_email: "sam@example.test",
  address_line1: "10 Market Street",
  address_line2: "Suite 4",
  city: "Example City",
  region: "CA",
  postal_code: "90210",
  country_code: "US",
};

function cartFixture(quantity: number) {
  if (quantity === 0) return { items: [], item_count: 0, subtotal: 0, can_checkout: false };
  return {
    items: [{
      product_id: productId,
      product_slug: "silk-scarf",
      name: "Silk Scarf",
      sku: "SC-01",
      unit_price: 42.5,
      quantity,
      line_total: 42.5 * quantity,
      inventory_quantity: 4,
      available: true,
    }],
    item_count: quantity,
    subtotal: 42.5 * quantity,
    can_checkout: true,
  };
}

const orderReceipt = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  order_number: orderNumber,
  status: "awaiting_payment",
  payment_status: "not_configured",
  total: 85,
};

const orderDetails = {
  ...orderReceipt,
  currency: "USD",
  subtotal: 85,
  created_at: "2026-12-14T06:00:00.000Z",
  customer_name: checkoutFields.customer_name,
  customer_email: checkoutFields.customer_email,
  customer_phone: checkoutFields.customer_phone,
  address_line1: checkoutFields.address_line1,
  address_line2: checkoutFields.address_line2,
  city: checkoutFields.city,
  region: checkoutFields.region,
  postal_code: checkoutFields.postal_code,
  country_code: "US",
  items: [{
    product_name: "Silk Scarf",
    sku: "SC-01",
    unit_price: 42.5,
    quantity: 2,
    line_total: 85,
  }],
};

describe("safe guest storefront shopping flow through existing RPC service boundaries", () => {
  it("browses the cart lifecycle, submits validated checkout fields, and retrieves the guest receipt fixture", async () => {
    let quantity = 0;
    const rpc = vi.fn(async (name: string, args: Record<string, unknown>) => {
      switch (name) {
        case "get_public_store_cart":
          return { data: cartFixture(quantity), error: null };
        case "add_public_store_cart_item":
          quantity += Number(args.p_quantity);
          return { data: cartFixture(quantity), error: null };
        case "set_public_store_cart_item":
          quantity = Number(args.p_quantity);
          return { data: cartFixture(quantity), error: null };
        case "remove_public_store_cart_item":
          quantity = 0;
          return { data: cartFixture(quantity), error: null };
        case "create_public_store_order":
          quantity = 0;
          return { data: orderReceipt, error: null };
        case "get_public_store_order":
          return { data: orderDetails, error: null };
        default:
          return { data: null, error: { code: "42883", message: `Unexpected RPC: ${name}` } };
      }
    });
    const supabase = { rpc } as unknown as SupabaseClient;

    expect((await CommerceService.getCart(supabase, storeSlug, sessionToken)).items).toHaveLength(0);
    await CommerceService.addCartItem(supabase, storeSlug, sessionToken, productId, 1);
    expect((await CommerceService.getCart(supabase, storeSlug, sessionToken)).subtotal).toBe(42.5);
    await CommerceService.setCartItem(supabase, storeSlug, sessionToken, productId, 2);
    expect((await CommerceService.getCart(supabase, storeSlug, sessionToken)).subtotal).toBe(85);
    await CommerceService.removeCartItem(supabase, storeSlug, sessionToken, productId);
    expect((await CommerceService.getCart(supabase, storeSlug, sessionToken)).items).toHaveLength(0);

    await CommerceService.addCartItem(supabase, storeSlug, sessionToken, productId, 2);
    const receipt = await CommerceService.createOrder(
      supabase,
      storeSlug,
      sessionToken,
      idempotencyKey,
      checkoutFields,
    );
    expect(receipt.order_number).toBe(orderNumber);
    expect((await CommerceService.getCart(supabase, storeSlug, sessionToken)).items).toHaveLength(0);

    const verifiedReceipt = await CommerceService.getCustomerOrder(
      supabase,
      storeSlug,
      orderNumber,
      sessionToken,
    );
    expect(verifiedReceipt).toMatchObject({ order_number: orderNumber, subtotal: 85, items: [{ quantity: 2 }] });

    const calls = rpc.mock.calls;
    expect(calls.map(([name]) => name)).toEqual([
      "get_public_store_cart",
      "add_public_store_cart_item",
      "get_public_store_cart",
      "set_public_store_cart_item",
      "get_public_store_cart",
      "remove_public_store_cart_item",
      "get_public_store_cart",
      "add_public_store_cart_item",
      "create_public_store_order",
      "get_public_store_cart",
      "get_public_store_order",
    ]);
    const createOrderArgs = calls.find(([name]) => name === "create_public_store_order")?.[1];
    expect(createOrderArgs).toMatchObject({
      p_slug: storeSlug,
      p_session_token: sessionToken,
      p_idempotency_key: idempotencyKey,
      p_customer_email: checkoutFields.customer_email,
    });
    expect(Object.keys(createOrderArgs ?? {}).some((key) => /price|total|amount/i.test(key))).toBe(false);
    expect(calls.at(-1)?.[1]).toMatchObject({
      p_slug: storeSlug,
      p_order_number: orderNumber,
      p_session_token: sessionToken,
    });
  });
});

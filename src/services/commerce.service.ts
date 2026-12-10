import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/domain/common/errors";
import {
  cartQuantitySchema,
  cartSessionTokenSchema,
  cartSummarySchema,
  checkoutInputSchema,
  customerOrderDetailsSchema,
  orderNumberSchema,
  orderReceiptSchema,
  orderStatusSchema,
  uuidSchema,
} from "@/domain/commerce/schemas";
import type {
  CustomerOrderDetails,
  MerchantOrderDetails,
  MerchantOrderSummary,
  OrderReceipt,
  OrderStatus,
  StoreCartSummary,
} from "@/domain/commerce/types";
import { tenantSlugSchema } from "@/domain/tenant/schemas";

function parsedOrThrow<T>(result: { success: true; data: T } | { success: false }): T {
  if (!result.success) throw new AppError("VALIDATION_ERROR", "Enter valid commerce information");
  return result.data;
}

function mapCommerceError(error: { code?: string; message?: string }): AppError {
  if (error.code === "22023") return new AppError("VALIDATION_ERROR", error.message || "Enter valid information");
  if (error.code === "23514") return new AppError("CONFLICT", error.message || "Product availability changed. Review your cart.");
  if (error.code === "23505") return new AppError("CONFLICT", "This request was already submitted");
  if (error.code === "42501") return new AppError("FORBIDDEN", "You are not authorized to access this commerce record");
  if (error.code === "P0002") return new AppError("NOT_FOUND", error.message || "The requested store or product is unavailable");
  return new AppError("INTERNAL_ERROR", "The commerce request could not be completed");
}

function normalizeCart(data: unknown): StoreCartSummary {
  const parsed = cartSummarySchema.safeParse(data);
  if (!parsed.success) throw new AppError("INTERNAL_ERROR", "The store returned an invalid cart response");
  return parsed.data;
}

function normalizeReceipt(data: unknown): OrderReceipt {
  const parsed = orderReceiptSchema.safeParse(data);
  if (!parsed.success) throw new AppError("INTERNAL_ERROR", "The store returned an invalid order response");
  return parsed.data;
}

export class CommerceService {
  static async getCart(supabase: SupabaseClient, rawSlug: string, rawToken: string): Promise<StoreCartSummary> {
    const slug = parsedOrThrow(tenantSlugSchema.safeParse(rawSlug));
    const token = parsedOrThrow(cartSessionTokenSchema.safeParse(rawToken));
    const { data, error } = await supabase.rpc("get_public_store_cart", {
      p_slug: slug,
      p_session_token: token,
    });
    if (error) throw mapCommerceError(error);
    return normalizeCart(data);
  }

  static async setCartItem(
    supabase: SupabaseClient,
    rawSlug: string,
    rawToken: string,
    rawProductId: string,
    rawQuantity: unknown,
  ): Promise<StoreCartSummary> {
    const slug = parsedOrThrow(tenantSlugSchema.safeParse(rawSlug));
    const token = parsedOrThrow(cartSessionTokenSchema.safeParse(rawToken));
    const productId = parsedOrThrow(uuidSchema.safeParse(rawProductId));
    const quantity = parsedOrThrow(cartQuantitySchema.safeParse(rawQuantity));
    const { data, error } = await supabase.rpc("set_public_store_cart_item", {
      p_slug: slug,
      p_session_token: token,
      p_product_id: productId,
      p_quantity: quantity,
    });
    if (error) throw mapCommerceError(error);
    return normalizeCart(data);
  }

  static async addCartItem(
    supabase: SupabaseClient,
    rawSlug: string,
    rawToken: string,
    rawProductId: string,
    rawQuantity: unknown,
  ): Promise<StoreCartSummary> {
    const slug = parsedOrThrow(tenantSlugSchema.safeParse(rawSlug));
    const token = parsedOrThrow(cartSessionTokenSchema.safeParse(rawToken));
    const productId = parsedOrThrow(uuidSchema.safeParse(rawProductId));
    const quantity = parsedOrThrow(cartQuantitySchema.safeParse(rawQuantity));
    const { data, error } = await supabase.rpc("add_public_store_cart_item", {
      p_slug: slug,
      p_session_token: token,
      p_product_id: productId,
      p_quantity: quantity,
    });
    if (error) throw mapCommerceError(error);
    return normalizeCart(data);
  }

  static async removeCartItem(
    supabase: SupabaseClient,
    rawSlug: string,
    rawToken: string,
    rawProductId: string,
  ): Promise<StoreCartSummary> {
    const slug = parsedOrThrow(tenantSlugSchema.safeParse(rawSlug));
    const token = parsedOrThrow(cartSessionTokenSchema.safeParse(rawToken));
    const productId = parsedOrThrow(uuidSchema.safeParse(rawProductId));
    const { data, error } = await supabase.rpc("remove_public_store_cart_item", {
      p_slug: slug,
      p_session_token: token,
      p_product_id: productId,
    });
    if (error) throw mapCommerceError(error);
    return normalizeCart(data);
  }

  static async createOrder(
    supabase: SupabaseClient,
    rawSlug: string,
    rawToken: string,
    rawIdempotencyKey: string,
    rawInput: unknown,
  ): Promise<OrderReceipt> {
    const slug = parsedOrThrow(tenantSlugSchema.safeParse(rawSlug));
    const token = parsedOrThrow(cartSessionTokenSchema.safeParse(rawToken));
    const idempotencyKey = parsedOrThrow(uuidSchema.safeParse(rawIdempotencyKey));
    const input = parsedOrThrow(checkoutInputSchema.safeParse(rawInput));
    const { data, error } = await supabase.rpc("create_public_store_order", {
      p_slug: slug,
      p_session_token: token,
      p_idempotency_key: idempotencyKey,
      p_customer_name: input.customer_name,
      p_customer_phone: input.customer_phone,
      p_customer_email: input.customer_email,
      p_address_line1: input.address_line1,
      p_address_line2: input.address_line2,
      p_city: input.city,
      p_region: input.region,
      p_postal_code: input.postal_code,
      p_country_code: input.country_code,
    });
    if (error) throw mapCommerceError(error);
    return normalizeReceipt(data);
  }

  static async getCustomerOrder(
    supabase: SupabaseClient,
    rawSlug: string,
    rawOrderNumber: string,
    rawToken: string,
  ): Promise<CustomerOrderDetails | null> {
    const slug = parsedOrThrow(tenantSlugSchema.safeParse(rawSlug));
    const orderNumber = parsedOrThrow(orderNumberSchema.safeParse(rawOrderNumber));
    const token = parsedOrThrow(cartSessionTokenSchema.safeParse(rawToken));
    const { data, error } = await supabase.rpc("get_public_store_order", {
      p_slug: slug,
      p_order_number: orderNumber,
      p_session_token: token,
    });
    if (error) throw mapCommerceError(error);
    if (data === null) return null;
    const parsed = customerOrderDetailsSchema.safeParse(data);
    if (!parsed.success) throw new AppError("INTERNAL_ERROR", "The store returned an invalid order response");
    return parsed.data;
  }

  static async listMerchantOrders(supabase: SupabaseClient, tenantId: string): Promise<MerchantOrderSummary[]> {
    const id = parsedOrThrow(uuidSchema.safeParse(tenantId));
    const { data, error } = await supabase
      .from("store_orders")
      .select("id, order_number, customer_name, customer_email, currency, total_amount, status, payment_status, created_at")
      .eq("tenant_id", id)
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw mapCommerceError(error);
    return (data ?? []) as MerchantOrderSummary[];
  }

  static async getMerchantOrder(
    supabase: SupabaseClient,
    tenantId: string,
    orderId: string,
  ): Promise<MerchantOrderDetails> {
    const tenant = parsedOrThrow(uuidSchema.safeParse(tenantId));
    const id = parsedOrThrow(uuidSchema.safeParse(orderId));
    const { data: order, error } = await supabase
      .from("store_orders")
      .select("id, order_number, customer_name, customer_email, customer_phone, address_line1, address_line2, city, region, postal_code, country_code, currency, subtotal, total_amount, status, payment_status, created_at")
      .eq("tenant_id", tenant)
      .eq("id", id)
      .maybeSingle();
    if (error) throw mapCommerceError(error);
    if (!order) throw new AppError("NOT_FOUND", "Order not found in this workspace");

    const { data: items, error: itemsError } = await supabase
      .from("store_order_items")
      .select("product_name, sku, unit_price, quantity, line_total")
      .eq("tenant_id", tenant)
      .eq("order_id", id)
      .order("created_at", { ascending: true });
    if (itemsError) throw mapCommerceError(itemsError);

    return { ...order, items: items ?? [] } as MerchantOrderDetails;
  }

  static async updateMerchantOrderStatus(
    supabase: SupabaseClient,
    tenantId: string,
    orderId: string,
    rawStatus: unknown,
  ): Promise<void> {
    const tenant = parsedOrThrow(uuidSchema.safeParse(tenantId));
    const id = parsedOrThrow(uuidSchema.safeParse(orderId));
    const status = parsedOrThrow(orderStatusSchema.safeParse(rawStatus)) as OrderStatus;
    const { error } = await supabase.rpc("update_store_order_status", {
      p_tenant_id: tenant,
      p_order_id: id,
      p_status: status,
    });
    if (error) throw mapCommerceError(error);
  }
}

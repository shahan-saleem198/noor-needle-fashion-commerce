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
  orderQuerySchema,
  orderReceiptSchema,
  orderStatusSchema,
  uuidSchema,
} from "@/domain/commerce/schemas";
import type {
  CustomerOrderDetails,
  MerchantOrderDetails,
  MerchantOrderOverview,
  MerchantOrderSummary,
  OrderReceipt,
  OrderStatus,
  PaginatedOrdersResult,
  StoreCartSummary,
} from "@/domain/commerce/types";
import { tenantSlugSchema } from "@/domain/tenant/schemas";
import { computePagination, sanitizeSearchTerm } from "@/lib/utils";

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

async function countTenantOrders(
  supabase: SupabaseClient,
  tenantId: string,
  statuses?: readonly OrderStatus[],
): Promise<number> {
  let query = supabase
    .from("store_orders")
    .select("id", { count: "exact", head: true })
    .eq("tenant_id", tenantId);

  if (statuses && statuses.length > 0) {
    query = query.in("status", [...statuses]);
  }

  const { count, error } = await query;
  if (error) throw mapCommerceError(error);
  return count ?? 0;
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

  /**
   * Clears every item in a guest store cart through existing bearer-token-checked
   * remove RPC calls without bypassing store_cart_items RLS restrictions.
   */
  static async clearCart(
    supabase: SupabaseClient,
    rawSlug: string,
    rawToken: string,
  ): Promise<StoreCartSummary> {
    const slug = parsedOrThrow(tenantSlugSchema.safeParse(rawSlug));
    const token = parsedOrThrow(cartSessionTokenSchema.safeParse(rawToken));
    const cart = await this.getCart(supabase, slug, token);
    if (cart.items.length === 0) {
      return { items: [], item_count: 0, subtotal: 0, can_checkout: false };
    }
    await Promise.all(
      cart.items.map((item) => this.removeCartItem(supabase, slug, token, item.product_id)),
    );
    return this.getCart(supabase, slug, token);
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

  /**
   * Lists merchant orders with server-side tenant filtering, search by order number
   * or customer details, status/date filters, sorting, and pagination.
   */
  static async listMerchantOrdersFiltered(
    supabase: SupabaseClient,
    tenantId: string,
    rawQuery: unknown = {},
  ): Promise<PaginatedOrdersResult> {
    const id = parsedOrThrow(uuidSchema.safeParse(tenantId));
    const parsedQuery = parsedOrThrow(orderQuerySchema.safeParse(rawQuery));

    const buildFilteredQuery = () => {
      let query = supabase
        .from("store_orders")
        .select(
          "id, order_number, customer_name, customer_email, currency, total_amount, status, payment_status, created_at",
          { count: "exact" },
        )
        .eq("tenant_id", id);

      if (parsedQuery.status !== "all") {
        query = query.eq("status", parsedQuery.status);
      }

      if (parsedQuery.dateFrom) {
        query = query.gte("created_at", `${parsedQuery.dateFrom}T00:00:00.000Z`);
      }

      if (parsedQuery.dateTo) {
        query = query.lte("created_at", `${parsedQuery.dateTo}T23:59:59.999Z`);
      }

      const safeSearch = sanitizeSearchTerm(parsedQuery.search);
      if (safeSearch) {
        query = query.or(
          `order_number.ilike.%${safeSearch}%,customer_name.ilike.%${safeSearch}%,customer_email.ilike.%${safeSearch}%`,
        );
      }

      return query.order("created_at", { ascending: parsedQuery.sort === "oldest" });
    };

    const initialFrom = (parsedQuery.page - 1) * parsedQuery.pageSize;
    const initialTo = initialFrom + parsedQuery.pageSize - 1;
    const { data, count, error } = await buildFilteredQuery().range(initialFrom, initialTo);
    if (error) throw mapCommerceError(error);

    const total = count ?? (data?.length ?? 0);
    const meta = computePagination(total, parsedQuery.page, parsedQuery.pageSize);

    if (parsedQuery.page > meta.totalPages && total > 0) {
      const clamped = await buildFilteredQuery().range(meta.from, meta.to);
      if (clamped.error) throw mapCommerceError(clamped.error);
      return {
        items: (clamped.data ?? []) as MerchantOrderSummary[],
        total,
        page: meta.page,
        pageSize: meta.pageSize,
        totalPages: meta.totalPages,
      };
    }

    return {
      items: (data ?? []) as MerchantOrderSummary[],
      total,
      page: meta.page,
      pageSize: meta.pageSize,
      totalPages: meta.totalPages,
    };
  }

  /**
   * Computes exact tenant-scoped order counts across fulfilment states alongside
   * the five most recent orders for dashboard overview reporting.
   */
  static async getMerchantOrderOverview(
    supabase: SupabaseClient,
    tenantId: string,
    recentLimit = 5,
  ): Promise<MerchantOrderOverview> {
    const id = parsedOrThrow(uuidSchema.safeParse(tenantId));
    const safeLimit = Math.max(1, Math.min(20, Math.trunc(recentLimit)));

    const [total, pending, processing, completed, cancelled, recentResult] = await Promise.all([
      countTenantOrders(supabase, id),
      countTenantOrders(supabase, id, ["awaiting_payment", "confirmed"]),
      countTenantOrders(supabase, id, ["processing", "shipped"]),
      countTenantOrders(supabase, id, ["delivered"]),
      countTenantOrders(supabase, id, ["cancelled"]),
      supabase
        .from("store_orders")
        .select("id, order_number, customer_name, customer_email, currency, total_amount, status, payment_status, created_at")
        .eq("tenant_id", id)
        .order("created_at", { ascending: false })
        .limit(safeLimit),
    ]);

    if (recentResult.error) throw mapCommerceError(recentResult.error);

    return {
      total,
      pending,
      processing,
      completed,
      cancelled,
      recentOrders: (recentResult.data ?? []) as MerchantOrderSummary[],
    };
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
      .select("id, order_number, customer_name, customer_email, customer_phone, address_line1, address_line2, city, region, postal_code, country_code, currency, subtotal, shipping_amount, tax_amount, total_amount, status, payment_status, payment_provider, payment_reference, created_at")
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

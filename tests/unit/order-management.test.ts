import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { orderQuerySchema } from "@/domain/commerce/schemas";
import { ALLOWED_ORDER_TRANSITIONS, getFulfillmentLabel } from "@/domain/commerce/types";
import { CommerceService } from "@/services/commerce.service";

const tenantId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const orderId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("Order management filtering, transitions, and tenant scoping", () => {
  it("normalizes inverted date ranges in orderQuerySchema", () => {
    const parsed = orderQuerySchema.parse({
      dateFrom: "2026-12-12",
      dateTo: "2026-12-01",
      sort: "oldest",
    });
    expect(parsed.dateFrom).toBe("2026-12-01");
    expect(parsed.dateTo).toBe("2026-12-12");
    expect(parsed.sort).toBe("oldest");
  });

  it("pins filtered order listing queries to tenant ID with safe search and date bounds", async () => {
    const eqs: Array<[string, unknown]> = [];
    const gtes: Array<[string, unknown]> = [];
    const ltes: Array<[string, unknown]> = [];
    const ors: string[] = [];
    const orders: Array<[string, boolean | undefined]> = [];

    const builder: Record<string, unknown> = {};
    builder.select = vi.fn(() => builder);
    builder.eq = vi.fn((col: string, val: unknown) => {
      eqs.push([col, val]);
      return builder;
    });
    builder.gte = vi.fn((col: string, val: unknown) => {
      gtes.push([col, val]);
      return builder;
    });
    builder.lte = vi.fn((col: string, val: unknown) => {
      ltes.push([col, val]);
      return builder;
    });
    builder.or = vi.fn((expr: string) => {
      ors.push(expr);
      return builder;
    });
    builder.order = vi.fn((col: string, opts?: { ascending?: boolean }) => {
      orders.push([col, opts?.ascending]);
      return builder;
    });
    builder.range = vi.fn(() => builder);
    builder.then = (resolve: (value: unknown) => unknown) =>
      Promise.resolve({ data: [], count: 0, error: null }).then(resolve);

    const from = vi.fn(() => builder);
    const supabase = { from } as unknown as SupabaseClient;

    const result = await CommerceService.listMerchantOrdersFiltered(supabase, tenantId, {
      search: "AF-1234,(drop)",
      status: "processing",
      dateFrom: "2026-12-01",
      dateTo: "2026-12-10",
      sort: "oldest",
      page: 2,
      pageSize: 15,
    });

    expect(result).toEqual({ items: [], total: 0, page: 1, pageSize: 15, totalPages: 1 });
    expect(from).toHaveBeenCalledWith("store_orders");
    expect(eqs).toContainEqual(["tenant_id", tenantId]);
    expect(eqs).toContainEqual(["status", "processing"]);
    expect(gtes).toContainEqual(["created_at", "2026-12-01T00:00:00.000Z"]);
    expect(ltes).toContainEqual(["created_at", "2026-12-10T23:59:59.999Z"]);
    expect(ors[0]).toBe(
      "order_number.ilike.%AF-1234 drop%,customer_name.ilike.%AF-1234 drop%,customer_email.ilike.%AF-1234 drop%",
    );
    expect(orders).toContainEqual(["created_at", true]);
  });

  it("matches migration 0007 state transition rules and rejects invalid target statuses", async () => {
    expect(ALLOWED_ORDER_TRANSITIONS.awaiting_payment).toEqual(["confirmed", "cancelled"]);
    expect(ALLOWED_ORDER_TRANSITIONS.shipped).toEqual(["delivered"]);
    expect(ALLOWED_ORDER_TRANSITIONS.delivered).toEqual([]);
    expect(ALLOWED_ORDER_TRANSITIONS.cancelled).toEqual([]);
    expect(getFulfillmentLabel("cancelled")).toContain("stock restored");

    const rpc = vi.fn(async () => ({ error: null }));
    const supabase = { rpc } as unknown as SupabaseClient;

    await expect(
      CommerceService.updateMerchantOrderStatus(supabase, tenantId, orderId, "refunded"),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(rpc).not.toHaveBeenCalled();

    await CommerceService.updateMerchantOrderStatus(supabase, tenantId, orderId, "confirmed");
    expect(rpc).toHaveBeenCalledWith("update_store_order_status", {
      p_tenant_id: tenantId,
      p_order_id: orderId,
      p_status: "confirmed",
    });
  });
});

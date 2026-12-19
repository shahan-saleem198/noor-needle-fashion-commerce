export const ORDER_STATUSES = [
  "awaiting_payment",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_SORT_OPTIONS = ["newest", "oldest"] as const;
export type OrderSortOption = (typeof ORDER_SORT_OPTIONS)[number];

/**
 * Mirrors the exact allowed state transitions enforced by update_store_order_status()
 * in migration 0007.
 */
export const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  awaiting_payment: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export function getFulfillmentLabel(status: OrderStatus): string {
  switch (status) {
    case "awaiting_payment":
      return "Awaiting confirmation";
    case "confirmed":
      return "Queued for fulfilment";
    case "processing":
      return "Preparing items";
    case "shipped":
      return "Dispatched / in transit";
    case "delivered":
      return "Delivered";
    case "cancelled":
      return "Cancelled (stock restored)";
  }
}

export const PAYMENT_STATUSES = ["not_configured", "pending", "paid", "failed", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface StoreCartLine {
  product_id: string;
  product_slug: string;
  name: string;
  sku: string;
  unit_price: number;
  quantity: number;
  line_total: number;
  inventory_quantity: number;
  available: boolean;
}

export interface StoreCartSummary {
  items: StoreCartLine[];
  item_count: number;
  subtotal: number;
  can_checkout: boolean;
}

export interface OrderReceipt {
  id: string;
  order_number: string;
  status: OrderStatus;
  payment_status: PaymentStatus;
  total: number;
}

export interface OrderItemSnapshot {
  product_name: string;
  sku: string;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface CustomerOrderDetails extends OrderReceipt {
  currency: string;
  subtotal: number;
  created_at: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  address_line1: string;
  address_line2: string;
  city: string;
  region: string;
  postal_code: string;
  country_code: string;
  items: OrderItemSnapshot[];
}

export interface MerchantOrderSummary {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  currency: string;
  total_amount: number;
  status: OrderStatus;
  payment_status: PaymentStatus;
  created_at: string;
}

export interface MerchantOrderOverview {
  total: number;
  pending: number;
  processing: number;
  completed: number;
  cancelled: number;
  recentOrders: MerchantOrderSummary[];
}

export interface MerchantOrderDetails extends MerchantOrderSummary {
  customer_phone: string;
  address_line1: string;
  address_line2: string;
  city: string;
  region: string;
  postal_code: string;
  country_code: string;
  subtotal: number;
  shipping_amount: number;
  tax_amount: number;
  payment_provider: string | null;
  payment_reference: string | null;
  items: OrderItemSnapshot[];
}

export interface OrderListQuery {
  search: string;
  status: OrderStatus | "all";
  dateFrom: string;
  dateTo: string;
  sort: OrderSortOption;
  page: number;
  pageSize: number;
}

export interface PaginatedOrdersResult {
  items: MerchantOrderSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

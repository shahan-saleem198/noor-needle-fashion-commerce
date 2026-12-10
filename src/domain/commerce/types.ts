export const ORDER_STATUSES = [
  "awaiting_payment",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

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

export interface MerchantOrderDetails extends MerchantOrderSummary {
  customer_phone: string;
  address_line1: string;
  address_line2: string;
  city: string;
  region: string;
  postal_code: string;
  country_code: string;
  subtotal: number;
  items: OrderItemSnapshot[];
}

import { z } from "zod";
import { ORDER_STATUSES, PAYMENT_STATUSES } from "./types";

export const cartQuantitySchema = z.coerce.number().int("Quantity must be a whole number").min(1).max(99);
export const uuidSchema = z.string().uuid();
export const orderStatusSchema = z.enum(ORDER_STATUSES);
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES);
export const orderNumberSchema = z.string().regex(/^AF-[A-F0-9]{16}$/i, "Invalid order number");
export const cartSessionTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{40,128}$/, "Invalid cart session");

export const checkoutInputSchema = z.object({
  customer_name: z.string().trim().min(1, "Enter your name").max(160),
  customer_phone: z.string().trim().min(7, "Enter a valid phone number").max(30)
    .regex(/^[+0-9() .-]{7,30}$/, "Enter a valid phone number"),
  customer_email: z.string().trim().email("Enter a valid email address").max(254),
  address_line1: z.string().trim().min(1, "Enter a delivery address").max(200),
  address_line2: z.string().max(200).optional().default(""),
  city: z.string().trim().min(1, "Enter a city").max(100),
  region: z.string().max(100).optional().default(""),
  postal_code: z.string().max(32).optional().default(""),
  country_code: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "Use a two-letter country code"),
}).strict();

export const cartSummarySchema = z.object({
  items: z.array(z.object({
    product_id: uuidSchema,
    product_slug: z.string().min(1),
    name: z.string(),
    sku: z.string(),
    unit_price: z.coerce.number().finite().nonnegative(),
    quantity: z.number().int().min(1).max(99),
    line_total: z.coerce.number().finite().nonnegative(),
    inventory_quantity: z.number().int().nonnegative(),
    available: z.boolean(),
  }).strict()),
  item_count: z.number().int().nonnegative(),
  subtotal: z.coerce.number().finite().nonnegative(),
  can_checkout: z.boolean(),
}).strict();

export const orderReceiptSchema = z.object({
  id: uuidSchema,
  order_number: orderNumberSchema,
  status: orderStatusSchema,
  payment_status: paymentStatusSchema,
  total: z.coerce.number().finite().nonnegative(),
}).strict();

export const customerOrderDetailsSchema = orderReceiptSchema.extend({
  currency: z.string().length(3),
  subtotal: z.coerce.number().finite().nonnegative(),
  created_at: z.string().datetime({ offset: true }),
  customer_name: z.string(),
  customer_email: z.string().email(),
  customer_phone: z.string(),
  address_line1: z.string(),
  address_line2: z.string(),
  city: z.string(),
  region: z.string(),
  postal_code: z.string(),
  country_code: z.string().length(2),
  items: z.array(z.object({
    product_name: z.string(),
    sku: z.string(),
    unit_price: z.coerce.number().finite().nonnegative(),
    quantity: z.number().int().min(1),
    line_total: z.coerce.number().finite().nonnegative(),
  }).strict()),
}).strict();

export type CheckoutInput = z.infer<typeof checkoutInputSchema>;

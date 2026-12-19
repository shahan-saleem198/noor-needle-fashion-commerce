"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { AppError } from "@/domain/common/errors";
import { getPublicEnv } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getOrCreateCartSessionToken, readCartSessionToken } from "@/services/cart-session";
import { CommerceService } from "@/services/commerce.service";
import { TransactionalEmailService } from "@/services/notifications/email-provider";
import { PaymentService } from "@/services/payments/payment.service";

export type CartActionResult = { error?: string; item_count?: number };
export type OrderActionResult = { error?: string; order_number?: string; email_sent?: boolean };
export type PaymentInitiationActionResult = {
  error?: string;
  configured?: boolean;
  redirectUrl?: string;
};

function safeMessage(error: unknown, fallback: string): string {
  return error instanceof AppError ? error.message : fallback;
}

export async function addToCartAction(slug: string, productId: string, quantity: number): Promise<CartActionResult> {
  try {
    const token = await getOrCreateCartSessionToken(slug);
    const supabase = await createServerSupabaseClient();
    const cart = await CommerceService.addCartItem(supabase, slug, token, productId, quantity);
    revalidatePath(`/store/${slug}/cart`);
    return { item_count: cart.item_count };
  } catch (error) {
    return { error: safeMessage(error, "Could not add this item to your bag.") };
  }
}

export async function setCartQuantityAction(slug: string, productId: string, quantity: number): Promise<CartActionResult> {
  try {
    const token = await readCartSessionToken(slug);
    if (!token) return { error: "Your cart session has expired. Add the item again." };
    const supabase = await createServerSupabaseClient();
    const cart = await CommerceService.setCartItem(supabase, slug, token, productId, quantity);
    revalidatePath(`/store/${slug}/cart`);
    revalidatePath(`/store/${slug}/checkout`);
    return { item_count: cart.item_count };
  } catch (error) {
    return { error: safeMessage(error, "Could not update your bag.") };
  }
}

export async function removeCartItemAction(slug: string, productId: string): Promise<CartActionResult> {
  try {
    const token = await readCartSessionToken(slug);
    if (!token) return { item_count: 0 };
    const supabase = await createServerSupabaseClient();
    const cart = await CommerceService.removeCartItem(supabase, slug, token, productId);
    revalidatePath(`/store/${slug}/cart`);
    revalidatePath(`/store/${slug}/checkout`);
    return { item_count: cart.item_count };
  } catch (error) {
    return { error: safeMessage(error, "Could not remove this item.") };
  }
}

export async function clearCartAction(slug: string): Promise<CartActionResult> {
  try {
    const token = await readCartSessionToken(slug);
    if (!token) return { item_count: 0 };
    const supabase = await createServerSupabaseClient();
    const cart = await CommerceService.clearCart(supabase, slug, token);
    revalidatePath(`/store/${slug}/cart`);
    revalidatePath(`/store/${slug}/checkout`);
    return { item_count: cart.item_count };
  } catch (error) {
    return { error: safeMessage(error, "Could not clear your shopping bag.") };
  }
}

export async function placeOrderAction(
  slug: string,
  idempotencyKey: string,
  formData: FormData,
): Promise<OrderActionResult> {
  try {
    const token = await readCartSessionToken(slug);
    if (!token) return { error: "Your cart session has expired. Return to your bag and try again." };
    const input = Object.fromEntries(formData.entries());
    const supabase = await createServerSupabaseClient();
    const order = await CommerceService.createOrder(supabase, slug, token, idempotencyKey, input);
    const recipientEmail = typeof input.customer_email === "string" ? input.customer_email : "";
    const emailResult = recipientEmail
      ? await TransactionalEmailService.sendOrderConfirmation({
          to: recipientEmail,
          storeName: slug,
          orderNumber: order.order_number,
          receiptPath: `/store/${slug}/orders/${order.order_number}`,
        })
      : { sent: false };
    revalidatePath(`/store/${slug}/cart`);
    revalidatePath(`/dashboard/${slug}/orders`);
    return { order_number: order.order_number, email_sent: emailResult.sent };
  } catch (error) {
    return { error: safeMessage(error, "Could not submit your order request.") };
  }
}

export async function initiateOrderPaymentAction(
  slug: string,
  orderNumber: string,
  idempotencyKey?: string,
): Promise<PaymentInitiationActionResult> {
  try {
    const token = await readCartSessionToken(slug);
    if (!token) {
      return { error: "Your verified order session has expired. Reopen your order lookup link." };
    }
    const supabase = await createServerSupabaseClient();
    const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
    const outcome = await PaymentService.initiateOrderPayment({
      supabase,
      tenantSlug: slug,
      orderNumber,
      cartSessionToken: token,
      idempotencyKey: idempotencyKey ?? randomUUID(),
      appOrigin: NEXT_PUBLIC_APP_URL,
    });

    if (!outcome.initiated) {
      return { configured: false, error: outcome.reason };
    }

    return { configured: true, redirectUrl: outcome.redirectUrl };
  } catch (error) {
    return { error: safeMessage(error, "Could not initialize payment session.") };
  }
}

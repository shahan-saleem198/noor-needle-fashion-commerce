"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/domain/common/errors";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { getOrCreateCartSessionToken, readCartSessionToken } from "@/services/cart-session";
import { CommerceService } from "@/services/commerce.service";

export type CartActionResult = { error?: string; item_count?: number };
export type OrderActionResult = { error?: string; order_number?: string };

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
    revalidatePath(`/store/${slug}/cart`);
    revalidatePath(`/dashboard/${slug}/orders`);
    return { order_number: order.order_number };
  } catch (error) {
    return { error: safeMessage(error, "Could not submit your order request.") };
  }
}

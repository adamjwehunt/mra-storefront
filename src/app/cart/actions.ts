"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { cartHeaderSummary, getCartAdapter, MAX_CART_QUANTITY, addCartLine, removeCartLine, updateCartLine, type CartResult, type CartSession } from "@/lib/cart";
import { CART_COOKIE, cartCookieOptions } from "@/lib/cart/session";
import { cartActionErrorMessage } from "@/lib/cart/action-errors";
import type { CartActionState } from "./action-state";

async function safeCartOperation(operation: () => Promise<CartResult>): Promise<CartResult> {
  try {
    return await operation();
  } catch {
    return { status: "error", cart: null } as const;
  }
}

function quantityFrom(formData: FormData) {
  const value = Number(formData.get("quantity"));
  return Number.isInteger(value) && value >= 1 && value <= MAX_CART_QUANTITY ? value : null;
}

async function sessionFromCookie(): Promise<CartSession> {
  const cookieStore = await cookies();
  return {
    cartId: cookieStore.get(CART_COOKIE)?.value,
    saveCartId(cartId) { cookieStore.set(CART_COOKIE, cartId, cartCookieOptions()); },
    clearCartId() { cookieStore.delete(CART_COOKIE); },
  };
}

export async function addCartLineAction(_previous: CartActionState, formData: FormData): Promise<CartActionState> {
  const merchandiseId = String(formData.get("merchandiseId") ?? "").trim();
  const quantity = quantityFrom(formData);
  if (!merchandiseId || !quantity) return { status: "error", message: "Choose an available option and a quantity before adding it to your cart." };

  const result = await safeCartOperation(async () => addCartLine(getCartAdapter(), await sessionFromCookie(), { merchandiseId, quantity }));
  if (result.status !== "ready" || !result.cart) return { status: "error", message: cartActionErrorMessage(result) };
  revalidatePath("/cart");
  return { status: "success", message: "Added to your cart.", cart: cartHeaderSummary(result) };
}

export async function updateCartLineAction(_previous: CartActionState, formData: FormData): Promise<CartActionState> {
  const id = String(formData.get("lineId") ?? "").trim();
  const merchandiseId = String(formData.get("merchandiseId") ?? "").trim();
  const quantity = quantityFrom(formData);
  if (!id || !quantity) return { status: "error", message: "Enter a quantity between 1 and 10." };

  const result = await safeCartOperation(async () => updateCartLine(getCartAdapter(), await sessionFromCookie(), { id, merchandiseId: merchandiseId || undefined, quantity }));
  if (result.status !== "ready" || !result.cart) return { status: "error", message: cartActionErrorMessage(result) };
  revalidatePath("/cart");
  return { status: "success", message: "Cart quantity updated.", cart: cartHeaderSummary(result) };
}

export async function removeCartLineAction(_previous: CartActionState, formData: FormData): Promise<CartActionState> {
  const id = String(formData.get("lineId") ?? "").trim();
  if (!id) return { status: "error", message: "This cart item could not be removed." };

  const result = await safeCartOperation(async () => removeCartLine(getCartAdapter(), await sessionFromCookie(), id));
  if (result.status !== "ready" || !result.cart) return { status: "error", message: cartActionErrorMessage(result) };
  revalidatePath("/cart");
  return { status: "success", message: "Removed from your cart.", cart: cartHeaderSummary(result) };
}

export async function clearExpiredCartAction() {
  const cookieStore = await cookies();
  cookieStore.delete(CART_COOKIE);
}

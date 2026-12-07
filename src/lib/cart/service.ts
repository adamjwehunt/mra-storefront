import type { CartAdapter, CartLineInput, CartLineUpdate, CartResult } from "./types";
import type { CartSession } from "./session";

function missingCart(message = "Your cart is no longer available."): CartResult {
  return { status: "not-found", cart: null, message };
}

function saveCart(session: CartSession, result: CartResult): CartResult {
  if (result.status === "ready" && result.cart) session.saveCartId(result.cart.id);
  return result;
}

export async function readCart(adapter: CartAdapter, session: CartSession): Promise<CartResult> {
  if (!session.cartId) return { status: "ready", cart: null };
  const result = await adapter.getCart(session.cartId);
  if (result.status === "not-found") session.clearCartId();
  return saveCart(session, result);
}

export async function addCartLine(adapter: CartAdapter, session: CartSession, line: CartLineInput): Promise<CartResult> {
  if (!session.cartId) return saveCart(session, await adapter.createCart([line]));

  const result = await adapter.addLines(session.cartId, [line]);
  if (result.status !== "not-found") return saveCart(session, result);

  session.clearCartId();
  return saveCart(session, await adapter.createCart([line]));
}

export async function updateCartLine(adapter: CartAdapter, session: CartSession, line: CartLineUpdate): Promise<CartResult> {
  if (!session.cartId) return missingCart();
  const result = await adapter.updateLines(session.cartId, [line]);
  if (result.status === "not-found") session.clearCartId();
  return saveCart(session, result);
}

export async function removeCartLine(adapter: CartAdapter, session: CartSession, lineId: string): Promise<CartResult> {
  if (!session.cartId) return missingCart();
  const result = await adapter.removeLines(session.cartId, [lineId]);
  if (result.status === "not-found") session.clearCartId();
  return saveCart(session, result);
}

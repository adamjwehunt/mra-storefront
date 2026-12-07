"use client";

import type { CartHeaderSummary } from "@/lib/cart/header-summary";

const cartStatusEvent = "mra-cart-status-change";

export function publishCartStatus(cart: CartHeaderSummary) {
  window.dispatchEvent(new CustomEvent<CartHeaderSummary>(cartStatusEvent, { detail: cart }));
}

export function subscribeToCartStatus(callback: (cart: CartHeaderSummary) => void) {
  const listener = (event: Event) => callback((event as CustomEvent<CartHeaderSummary>).detail);
  window.addEventListener(cartStatusEvent, listener);
  return () => window.removeEventListener(cartStatusEvent, listener);
}

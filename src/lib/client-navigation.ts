"use client";

/**
 * Session markers for overlay-style pages (work viewer, cart) so their close
 * controls can send the user back to where they came from — with the
 * browser restoring scroll position — instead of always jumping home.
 */
const VIEWER_ORIGIN_KEY = "mra-viewer-origin";
const CART_ORIGIN_KEY = "mra-cart-origin";

function safeStorage(): Storage | null {
  try { return window.sessionStorage; } catch { return null; }
}

export function markViewerOrigin() { safeStorage()?.setItem(VIEWER_ORIGIN_KEY, "1"); }
export function markCartOrigin() { safeStorage()?.setItem(CART_ORIGIN_KEY, "1"); }

export function consumeViewerOrigin() {
  const storage = safeStorage();
  const marked = storage?.getItem(VIEWER_ORIGIN_KEY) === "1";
  storage?.removeItem(VIEWER_ORIGIN_KEY);
  return marked;
}

export function consumeCartOrigin() {
  const storage = safeStorage();
  const marked = storage?.getItem(CART_ORIGIN_KEY) === "1";
  storage?.removeItem(CART_ORIGIN_KEY);
  return marked;
}

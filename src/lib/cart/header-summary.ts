import { formatMoney } from "@/lib/catalog";
import type { CartResult } from "./types";

export type CartHeaderSummary = {
  itemCount: number;
  total: string | null;
  status?: "unknown" | "ready" | "unavailable";
};

export const UNKNOWN_CART_SUMMARY: CartHeaderSummary = { itemCount: 0, total: null, status: "unknown" };
export const EMPTY_CART_SUMMARY: CartHeaderSummary = { itemCount: 0, total: null, status: "ready" };
export const UNAVAILABLE_CART_SUMMARY: CartHeaderSummary = { itemCount: 0, total: null, status: "unavailable" };

/**
 * Where the header reads cart state from after hydration. The cart cookie is
 * HTTP-only, so only the server can resolve it; the header shell itself stays
 * static and cacheable.
 */
export const CART_STATUS_ENDPOINT = "/api/cart-status";

export function cartHeaderSummary(result: CartResult | null): CartHeaderSummary {
  if (!result || result.status === "unavailable" || result.status === "error") return UNAVAILABLE_CART_SUMMARY;
  if (!result.cart || result.status !== "ready") return EMPTY_CART_SUMMARY;

  return {
    itemCount: result.cart.totalQuantity,
    total: formatMoney(result.cart.cost.totalAmount),
    status: "ready",
  };
}

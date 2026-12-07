import { describe, expect, it } from "vitest";
import { cartHeaderSummary } from "./header-summary";
import type { CartResult } from "./types";

const readyCart: CartResult = {
  status: "ready",
  cart: {
    id: "cart-id",
    checkoutUrl: "https://example.test/private-checkout",
    totalQuantity: 3,
    lines: [],
    cost: {
      subtotalAmount: { amount: "74.95", currencyCode: "USD" },
      totalAmount: { amount: "74.95", currencyCode: "USD" },
    },
  },
};

describe("cartHeaderSummary", () => {
  it("exposes only a safe cart count and formatted total", () => {
    expect(cartHeaderSummary(readyCart)).toEqual({ itemCount: 3, total: "$75", status: "ready" });
    expect(JSON.stringify(cartHeaderSummary(readyCart))).not.toContain("private-checkout");
  });

  it("falls back to a neutral empty cart status", () => {
    expect(cartHeaderSummary({ status: "not-found", cart: null })).toEqual({ itemCount: 0, total: null, status: "ready" });
    expect(cartHeaderSummary({ status: "unavailable", cart: null })).toEqual({ itemCount: 0, total: null, status: "unavailable" });
  });
});

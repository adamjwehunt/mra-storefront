import { describe, expect, it } from "vitest";
import { cartPreviewForClient } from "./preview";
import type { CartResult } from "./types";

describe("cartPreviewForClient", () => {
  it("removes Shopify's checkout URL before serializing cart data to the client", () => {
    const result: CartResult = {
      status: "ready",
      cart: { id: "cart", checkoutUrl: "https://example.test/checkouts/private", totalQuantity: 0, lines: [], cost: { subtotalAmount: { amount: "0", currencyCode: "USD" }, totalAmount: { amount: "0", currencyCode: "USD" } } },
    };
    expect(cartPreviewForClient(result)).toEqual({ status: "ready", cart: { id: "cart", totalQuantity: 0, lines: [], cost: { subtotalAmount: { amount: "0", currencyCode: "USD" }, totalAmount: { amount: "0", currencyCode: "USD" } } } });
  });
  it("replaces adapter failures with customer-safe copy", () => {
    expect(cartPreviewForClient({ status: "error", cart: null, message: "GraphQL token=secret checkoutUrl=private" })).toEqual({ status: "error", cart: null, message: "The cart could not be loaded. Please try again." });
  });
});

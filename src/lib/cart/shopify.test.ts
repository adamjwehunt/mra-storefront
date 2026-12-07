import { describe, expect, it, vi } from "vitest";
import { ShopifyCartAdapter } from "./shopify";

const cart = {
  id: "gid://shopify/Cart/1",
  checkoutUrl: "https://example.myshopify.com/checkouts/test",
  totalQuantity: 2,
  lines: { nodes: [{
    id: "gid://shopify/CartLine/1", quantity: 2,
    merchandise: { id: "gid://shopify/ProductVariant/1", title: "Small", price: { amount: "20.00", currencyCode: "USD" }, product: { title: "Moon Cat", handle: "moon-cat", featuredImage: { url: "https://cdn.shopify.com/moon-cat.jpg", altText: null, width: 1000, height: 1000 } } },
    cost: { totalAmount: { amount: "40.00", currencyCode: "USD" } },
  }] },
  cost: { subtotalAmount: { amount: "40.00", currencyCode: "USD" }, totalAmount: { amount: "40.00", currencyCode: "USD" } },
};

function response(body: unknown, ok = true) {
  return { ok, json: async () => body } as Response;
}

function adapter(body: unknown) {
  const fetcher = vi.fn().mockResolvedValue(response(body));
  return { adapter: new ShopifyCartAdapter({ storeDomain: "example.myshopify.com", privateAccessToken: "test-token" }, fetcher), fetcher };
}

describe("ShopifyCartAdapter", () => {
  it("maps a mocked cart-create response without exposing transport details", async () => {
    const { adapter: cartAdapter, fetcher } = adapter({ data: { cartCreate: { cart, userErrors: [] } } });

    const result = await cartAdapter.createCart([{ merchandiseId: "gid://shopify/ProductVariant/1", quantity: 2 }]);

    expect(result).toMatchObject({ status: "ready", cart: { id: cart.id, checkoutUrl: cart.checkoutUrl, lines: [{ merchandise: { product: { title: "Moon Cat" } } }] } });
    expect(fetcher).toHaveBeenCalledWith("https://example.myshopify.com/api/2026-07/graphql.json", expect.objectContaining({
      method: "POST",
      headers: { "Content-Type": "application/json", "Shopify-Storefront-Private-Token": "test-token" },
      signal: expect.any(AbortSignal),
    }));
    expect(JSON.parse(fetcher.mock.calls[0][1].body)).toMatchObject({ variables: { input: { lines: [{ merchandiseId: "gid://shopify/ProductVariant/1", quantity: 2 }] } } });
  });

  it("sends line updates and removals using Shopify cart identifiers", async () => {
    const { adapter: cartAdapter, fetcher } = adapter({ data: { cartLinesUpdate: { cart, userErrors: [] } } });
    await cartAdapter.updateLines(cart.id, [{ id: "gid://shopify/CartLine/1", merchandiseId: "gid://shopify/ProductVariant/1", quantity: 3 }]);
    expect(JSON.parse(fetcher.mock.calls[0][1].body).variables).toEqual({ cartId: cart.id, lines: [{ id: "gid://shopify/CartLine/1", merchandiseId: "gid://shopify/ProductVariant/1", quantity: 3 }] });

    const remove = adapter({ data: { cartLinesRemove: { cart, userErrors: [] } } });
    await remove.adapter.removeLines(cart.id, ["gid://shopify/CartLine/1"]);
    expect(JSON.parse(remove.fetcher.mock.calls[0][1].body).variables).toEqual({ cartId: cart.id, lineIds: ["gid://shopify/CartLine/1"] });
  });

  it("surfaces mocked sold-out and recoverable Storefront user errors", async () => {
    const { adapter: cartAdapter } = adapter({ data: { cartLinesAdd: { cart: null, userErrors: [{ message: "The selected variant is sold out." }] } } });
    await expect(cartAdapter.addLines(cart.id, [{ merchandiseId: "gid://shopify/ProductVariant/1", quantity: 1 }])).resolves.toEqual({ status: "error", cart: null, message: "The selected variant is sold out." });
  });

  it("maps a missing-cart userError (null cart) on add, update and remove to not-found", async () => {
    const payload = (operation: string) => ({ data: { [operation]: { cart: null, userErrors: [{ code: "INVALID", field: ["cartId"], message: "The specified cart does not exist." }] } } });
    const line = { merchandiseId: "gid://shopify/ProductVariant/1", quantity: 1 };
    await expect(adapter(payload("cartLinesAdd")).adapter.addLines(cart.id, [line])).resolves.toMatchObject({ status: "not-found", cart: null });
    await expect(adapter(payload("cartLinesUpdate")).adapter.updateLines(cart.id, [{ id: "l", quantity: 2 }])).resolves.toMatchObject({ status: "not-found", cart: null });
    await expect(adapter(payload("cartLinesRemove")).adapter.removeLines(cart.id, ["l"])).resolves.toMatchObject({ status: "not-found", cart: null });
  });

  it("treats a null cart without userErrors on an existing-cart mutation as not-found, but not on create", async () => {
    const none = (operation: string) => ({ data: { [operation]: { cart: null, userErrors: [] } } });
    await expect(adapter(none("cartLinesAdd")).adapter.addLines(cart.id, [])).resolves.toMatchObject({ status: "not-found" });
    await expect(adapter(none("cartCreate")).adapter.createCart([])).resolves.toMatchObject({ status: "error" });
  });

  it("does not treat a missing-cart message from cartCreate as expiry, and requests code/field/message", async () => {
    const { adapter: cartAdapter, fetcher } = adapter({ data: { cartCreate: { cart: null, userErrors: [{ code: "INVALID", field: ["input"], message: "The specified cart does not exist." }] } } });
    await expect(cartAdapter.createCart([])).resolves.toMatchObject({ status: "error" });
    expect(JSON.parse(fetcher.mock.calls[0][1].body).query).toContain("userErrors { code field message }");
  });

  it("does not make a request without server-side Storefront configuration", async () => {
    const fetcher = vi.fn();
    const cartAdapter = new ShopifyCartAdapter({}, fetcher);
    await expect(cartAdapter.getCart(cart.id)).resolves.toEqual({ status: "unavailable", cart: null, message: "Cart setup is not available." });
    expect(fetcher).not.toHaveBeenCalled();
  });
});

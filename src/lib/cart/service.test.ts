import { describe, expect, it, vi } from "vitest";
import { addCartLine, readCart, removeCartLine, updateCartLine } from "./service";
import type { Cart, CartAdapter } from "./types";
import type { CartSession } from "./session";

const cart: Cart = {
  id: "cart-1", checkoutUrl: "https://example.test/checkout", totalQuantity: 1, lines: [],
  cost: { subtotalAmount: { amount: "20.00", currencyCode: "USD" }, totalAmount: { amount: "20.00", currencyCode: "USD" } },
};

function session(cartId?: string): CartSession & { saved: string[]; cleared: number } {
  const state = {
    cartId,
    saved: [] as string[],
    cleared: 0,
    saveCartId(id: string) { state.saved.push(id); state.cartId = id; },
    clearCartId() { state.cleared += 1; state.cartId = undefined; },
  };
  return state;
}

function adapter(overrides: Partial<CartAdapter> = {}): CartAdapter {
  return {
    getCart: vi.fn().mockResolvedValue({ status: "ready", cart }),
    createCart: vi.fn().mockResolvedValue({ status: "ready", cart }),
    addLines: vi.fn().mockResolvedValue({ status: "ready", cart }),
    updateLines: vi.fn().mockResolvedValue({ status: "ready", cart }),
    removeLines: vi.fn().mockResolvedValue({ status: "ready", cart }),
    ...overrides,
  };
}

describe("cart service", () => {
  it("creates a cart and persists only its opaque cart ID", async () => {
    const cartAdapter = adapter();
    const cartSession = session();
    await addCartLine(cartAdapter, cartSession, { merchandiseId: "variant-1", quantity: 2 });
    expect(cartAdapter.createCart).toHaveBeenCalledWith([{ merchandiseId: "variant-1", quantity: 2 }]);
    expect(cartSession.saved).toEqual(["cart-1"]);
  });

  it("replaces an expired cart while adding a line", async () => {
    const cartAdapter = adapter({ addLines: vi.fn().mockResolvedValue({ status: "not-found", cart: null }) });
    const cartSession = session("expired-cart");
    await addCartLine(cartAdapter, cartSession, { merchandiseId: "variant-1", quantity: 1 });
    expect(cartSession.cleared).toBe(1);
    expect(cartAdapter.createCart).toHaveBeenCalledWith([{ merchandiseId: "variant-1", quantity: 1 }]);
  });

  it("recreates the cart and retries the add when Shopify reports the stored cart missing", async () => {
    const { ShopifyCartAdapter } = await import("./shopify");
    const newCart = { id: "gid://shopify/Cart/new", checkoutUrl: "https://example.test/c", totalQuantity: 1, lines: { nodes: [] }, cost: { subtotalAmount: { amount: "0.00", currencyCode: "USD" }, totalAmount: { amount: "0.00", currencyCode: "USD" } } };
    const fetcher = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { cartLinesAdd: { cart: null, userErrors: [{ code: "INVALID", field: ["cartId"], message: "The specified cart does not exist." }] } } }) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ data: { cartCreate: { cart: newCart, userErrors: [] } } }) });
    const real = new ShopifyCartAdapter({ storeDomain: "example.myshopify.com", privateAccessToken: "t" }, fetcher as never);
    const cartSession = session("gid://shopify/Cart/old");
    const result = await addCartLine(real, cartSession, { merchandiseId: "v1", quantity: 1 });
    expect(result.status).toBe("ready");
    expect(cartSession.cleared).toBe(1);
    expect(cartSession.saved).toEqual(["gid://shopify/Cart/new"]);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("clears a missing cart cookie and renders it as empty", async () => {
    const cartAdapter = adapter({ getCart: vi.fn().mockResolvedValue({ status: "not-found", cart: null }) });
    const cartSession = session("expired-cart");
    await expect(readCart(cartAdapter, cartSession)).resolves.toMatchObject({ status: "not-found", cart: null });
    expect(cartSession.cleared).toBe(1);
  });

  it("sends quantity changes and removals to the persisted cart", async () => {
    const cartAdapter = adapter();
    const cartSession = session("cart-1");
    await updateCartLine(cartAdapter, cartSession, { id: "line-1", merchandiseId: "variant-1", quantity: 3 });
    await removeCartLine(cartAdapter, cartSession, "line-1");
    expect(cartAdapter.updateLines).toHaveBeenCalledWith("cart-1", [{ id: "line-1", merchandiseId: "variant-1", quantity: 3 }]);
    expect(cartAdapter.removeLines).toHaveBeenCalledWith("cart-1", ["line-1"]);
  });

  it("clears expired cart cookies after update or remove failures", async () => {
    const updateSession = session("expired-update");
    const removeSession = session("expired-remove");
    const missingAdapter = adapter({ updateLines: vi.fn().mockResolvedValue({ status: "not-found", cart: null }), removeLines: vi.fn().mockResolvedValue({ status: "not-found", cart: null }) });
    await expect(updateCartLine(missingAdapter, updateSession, { id: "line", quantity: 2 })).resolves.toMatchObject({ status: "not-found" });
    await expect(removeCartLine(missingAdapter, removeSession, "line")).resolves.toMatchObject({ status: "not-found" });
    expect(updateSession.cleared).toBe(1);
    expect(removeSession.cleared).toBe(1);
  });
});

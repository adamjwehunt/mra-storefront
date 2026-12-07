import { beforeEach, describe, expect, it, vi } from "vitest";

const getCart = vi.fn();
const cookieStore = { get: vi.fn(), delete: vi.fn() };

vi.mock("next/headers", () => ({ cookies: async () => cookieStore }));
vi.mock("@/lib/cart", async () => {
  const actual = await vi.importActual<typeof import("@/lib/cart/header-summary")>("@/lib/cart/header-summary");
  return { ...actual, getCartAdapter: () => ({ getCart }) };
});

import { GET } from "./route";
import { CART_COOKIE } from "@/lib/cart/session";

describe("GET /api/cart-status", () => {
  beforeEach(() => {
    getCart.mockReset();
    cookieStore.get.mockReset();
    cookieStore.delete.mockReset();
  });

  it("reports an empty cart without calling Shopify when there is no cookie", async () => {
    cookieStore.get.mockReturnValue(undefined);
    const response = await GET();
    expect(await response.json()).toEqual({ itemCount: 0, total: null, status: "ready" });
    expect(getCart).not.toHaveBeenCalled();
  });

  it("resolves the cart behind the HTTP-only cookie", async () => {
    cookieStore.get.mockImplementation((name: string) => (name === CART_COOKIE ? { value: "cart-1" } : undefined));
    getCart.mockResolvedValue({
      status: "ready",
      cart: { totalQuantity: 3, cost: { totalAmount: { amount: "75.00", currencyCode: "USD" } } },
    });

    expect(await (await GET()).json()).toMatchObject({ itemCount: 3 });
    expect(getCart).toHaveBeenCalledWith("cart-1");
  });

  it("clears the cookie and reports an empty cart when the cart has expired", async () => {
    cookieStore.get.mockReturnValue({ value: "expired-cart" });
    getCart.mockResolvedValue({ status: "not-found", cart: null });
    expect(await (await GET()).json()).toEqual({ itemCount: 0, total: null, status: "ready" });
    expect(cookieStore.delete).toHaveBeenCalledWith(CART_COOKIE);
  });

  it("degrades to an empty cart instead of failing the header", async () => {
    cookieStore.get.mockReturnValue({ value: "cart-1" });
    getCart.mockRejectedValue(new Error("storefront down"));
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ itemCount: 0, total: null, status: "unavailable" });
  });

  it("is never cached or indexed — it is per-visitor state", async () => {
    cookieStore.get.mockReturnValue(undefined);
    const response = await GET();
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
  });
});

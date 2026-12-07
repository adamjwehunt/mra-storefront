import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const getCart = vi.fn();
const cookieValue = vi.fn<() => string | undefined>();

vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => { const value = cookieValue(); return value ? { value } : undefined; } }) }));
vi.mock("@/lib/cart", () => ({ getCartAdapter: () => ({ getCart }) }));

import { POST } from "./route";

const HOST = "shop.myshopify.com";
const CHECKOUT_URL = `https://${HOST}/checkouts/abc`;
const ENV = { CHECKOUT_ENABLED: "true", SHOPIFY_STORE_DOMAIN: HOST, NEXT_PUBLIC_SITE_URL: "https://marisariveraart.com", SITE_NOINDEX: "false" };
const CART = "https://marisariveraart.com/cart?checkout=";

function cart(overrides: Record<string, unknown> = {}) {
  return { status: "ready", cart: { id: "c", checkoutUrl: CHECKOUT_URL, totalQuantity: 1, lines: [], cost: {}, ...overrides } };
}

function post(headers: Record<string, string> = {}) {
  return new NextRequest("https://marisariveraart.com/api/checkout", { method: "POST", headers });
}

const HTML = { accept: "text/html,application/xhtml+xml" };

describe("POST /api/checkout", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    getCart.mockReset();
    cookieValue.mockReset();
    cookieValue.mockReturnValue("cart-id");
    for (const [key, value] of Object.entries(ENV)) vi.stubEnv(key, value);
  });

  it("is a 404 with no redirect while checkout is disabled", async () => {
    vi.stubEnv("CHECKOUT_ENABLED", "false");
    const response = await POST(post(HTML));
    expect(response.status).toBe(404);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(getCart).not.toHaveBeenCalled();
  });

  it("is a 404 on a noindexed deployment even when the flag is set", async () => {
    vi.stubEnv("SITE_NOINDEX", "true");
    expect((await POST(post(HTML))).status).toBe(404);
  });

  it("rejects a cross-origin post", async () => {
    const response = await POST(post({ origin: "https://evil.test" }));
    expect(response.status).toBe(403);
    expect(getCart).not.toHaveBeenCalled();
  });

  it("303-redirects a valid cart to the validated checkout URL, privately", async () => {
    getCart.mockResolvedValue(cart());
    const response = await POST(post({ ...HTML, origin: "https://marisariveraart.com" }));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(CHECKOUT_URL);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
  });

  it("refuses a checkout URL on an unexpected host", async () => {
    getCart.mockResolvedValue(cart({ checkoutUrl: "https://evil.test/checkouts/abc" }));
    const json = await POST(post());
    expect(json.status).toBe(502);
    expect(json.headers.get("location")).toBeNull();
    const html = await POST(post(HTML));
    expect(html.status).toBe(303);
    expect(html.headers.get("location")).toBe(`${CART}unavailable`);
  });

  it("sends browser form posts back to the cart with a reason, and keeps JSON for other callers", async () => {
    cookieValue.mockReturnValue(undefined);
    const noCartHtml = await POST(post(HTML));
    expect(noCartHtml.status).toBe(303);
    expect(noCartHtml.headers.get("location")).toBe(`${CART}empty`);
    const noCartJson = await POST(post({ accept: "application/json" }));
    expect(noCartJson.status).toBe(409);
    expect(await noCartJson.json()).toEqual({ error: "no cart" });

    cookieValue.mockReturnValue("cart-id");
    getCart.mockResolvedValue(cart({ totalQuantity: 0 }));
    expect((await POST(post(HTML))).headers.get("location")).toBe(`${CART}empty`);

    getCart.mockResolvedValue({ status: "not-found", cart: null });
    expect((await POST(post(HTML))).headers.get("location")).toBe(`${CART}expired`);
    expect((await POST(post())).status).toBe(409);

    getCart.mockResolvedValue({ status: "unavailable", cart: null });
    expect((await POST(post(HTML))).headers.get("location")).toBe(`${CART}unavailable`);

    getCart.mockRejectedValue(new Error("boom"));
    expect((await POST(post(HTML))).headers.get("location")).toBe(`${CART}unavailable`);
  });

  it("exposes no GET handler", async () => {
    const route = await import("./route");
    expect((route as Record<string, unknown>).GET).toBeUndefined();
  });
});

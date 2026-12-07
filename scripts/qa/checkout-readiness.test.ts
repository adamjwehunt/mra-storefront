import { describe, expect, it } from "vitest";
import { findCheckoutLeaks, runCheckoutReadiness } from "./checkout-readiness.mjs";

const ORIGIN = "https://example.test";
const PRIVATE = { "cache-control": "private, no-store" };
const FORM = '<form method="post" action="/api/checkout"><button type="submit">Checkout</button></form>';

type Handler = (url: URL, init: RequestInit) => Response;

function fetcherFor(handler: Handler) {
  return (async (input: string | URL, init: RequestInit = {}) => handler(new URL(String(input)), init)) as unknown as typeof fetch;
}

function site({ enabled, cartBody = "<main>Your cart is empty.</main>" }: { enabled: boolean; cartBody?: string }): Handler {
  return (url, init) => {
    if (url.pathname === "/api/cart-status") return new Response(JSON.stringify({ itemCount: 0 }), { status: 200, headers: PRIVATE });
    if (url.pathname === "/api/checkout") {
      if (init.method !== "POST") return new Response("nope", { status: enabled ? 405 : 404, headers: PRIVATE });
      if (!enabled) return new Response('{"error":"not found"}', { status: 404, headers: PRIVATE });
      const headers = new Headers(init.headers);
      if ((headers.get("accept") ?? "").includes("text/html")) return new Response(null, { status: 303, headers: { ...PRIVATE, location: `${ORIGIN}/cart?checkout=empty` } });
      return new Response('{"error":"no cart"}', { status: 409, headers: PRIVATE });
    }
    return new Response(url.pathname === "/cart" ? cartBody : "<main>ok</main>", { status: 200 });
  };
}

describe("findCheckoutLeaks", () => {
  it("flags checkout URLs and controls by default", () => {
    expect(findCheckoutLeaks("https://x.myshopify.com/checkouts/abc").length).toBeGreaterThan(0);
    expect(findCheckoutLeaks(FORM).length).toBeGreaterThan(0);
  });

  it("allows the same-origin checkout control but never a checkout URL when checkout is expected", () => {
    expect(findCheckoutLeaks(FORM, { allowCheckoutControl: true })).toEqual([]);
    expect(findCheckoutLeaks(`${FORM}"checkoutUrl":"x"`, { allowCheckoutControl: true }).length).toBeGreaterThan(0);
    expect(findCheckoutLeaks("https://x.myshopify.com/checkouts/abc", { allowCheckoutControl: true }).length).toBeGreaterThan(0);
  });
});

describe("runCheckoutReadiness", () => {
  it("passes by default when checkout is dark", async () => {
    const report = await runCheckoutReadiness({ baseUrl: ORIGIN, fetcher: fetcherFor(site({ enabled: false })) });
    expect(report.checks.filter((check) => !check.passed)).toEqual([]);
  });

  it("fails by default if the handoff route is live or a control appears", async () => {
    const live = await runCheckoutReadiness({ baseUrl: ORIGIN, fetcher: fetcherFor(site({ enabled: true })) });
    expect(live.passed).toBe(false);
    const control = await runCheckoutReadiness({ baseUrl: ORIGIN, fetcher: fetcherFor(site({ enabled: false, cartBody: FORM })) });
    expect(control.passed).toBe(false);
  });

  it("passes with expectCheckout when the route is live and the form is present", async () => {
    const report = await runCheckoutReadiness({ baseUrl: ORIGIN, expectCheckout: true, fetcher: fetcherFor(site({ enabled: true, cartBody: FORM })) });
    expect(report.checks.filter((check) => !check.passed)).toEqual([]);
  });

  it("fails with expectCheckout if the route is still dark or a checkout URL leaks", async () => {
    const dark = await runCheckoutReadiness({ baseUrl: ORIGIN, expectCheckout: true, fetcher: fetcherFor(site({ enabled: false })) });
    expect(dark.passed).toBe(false);
    const leak = await runCheckoutReadiness({ baseUrl: ORIGIN, expectCheckout: true, fetcher: fetcherFor(site({ enabled: true, cartBody: `${FORM}https://x.myshopify.com/checkouts/abc` })) });
    expect(leak.passed).toBe(false);
  });
});

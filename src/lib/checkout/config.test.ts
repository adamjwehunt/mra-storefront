import { describe, expect, it } from "vitest";
import { checkoutFlagRequested, checkoutStatus, expectedCheckoutHost, resolvePublicSiteUrl, isAllowedCheckoutUrl } from "./config";

const COMPLETE = {
  CHECKOUT_ENABLED: "true",
  SHOPIFY_STORE_DOMAIN: "your-store.myshopify.com",
  NEXT_PUBLIC_SITE_URL: "https://marisariveraart.com",
  SITE_NOINDEX: "false",
};

describe("checkout is disabled by default", () => {
  it("is off with no configuration at all", () => {
    const status = checkoutStatus({});
    expect(status.enabled).toBe(false);
    expect(status.problems).toContain('CHECKOUT_ENABLED is not "true"');
  });

  it("treats only the exact string \"true\" as a request to enable", () => {
    for (const value of ["1", "yes", "TRUE", "on", "", undefined]) {
      expect(checkoutFlagRequested({ CHECKOUT_ENABLED: value })).toBe(false);
    }
    expect(checkoutFlagRequested({ CHECKOUT_ENABLED: "true" })).toBe(true);
  });

  it("stays off when the flag is set but configuration is incomplete", () => {
    expect(checkoutStatus({ ...COMPLETE, SHOPIFY_STORE_DOMAIN: "" }).enabled).toBe(false);
    expect(checkoutStatus({ ...COMPLETE, CHECKOUT_ENABLED: undefined }).enabled).toBe(false);
  });

  it("falls back to the canonical site URL when no site URL variable reaches the Worker", () => {
    const env = { ...COMPLETE, NEXT_PUBLIC_SITE_URL: undefined, SITE_URL: undefined };
    expect(checkoutStatus(env).enabled).toBe(true);
    expect(resolvePublicSiteUrl(env)).toBe("https://marisariveraart.com");
    expect(resolvePublicSiteUrl({ SITE_URL: "https://example.test/path" })).toBe("https://example.test");
    expect(resolvePublicSiteUrl({ SITE_URL: "not a url" })).toBe("https://marisariveraart.com");
  });

  it("refuses on a noindexed deployment even if the flag is set there by mistake", () => {
    // Preview must never be able to move real money, whatever its env says.
    const status = checkoutStatus({ ...COMPLETE, SITE_NOINDEX: "true" });
    expect(status.enabled).toBe(false);
    expect(status.problems.join(" ")).toContain("noindexed");
  });

  it("reports problems without leaking URLs or secrets", () => {
    const joined = checkoutStatus({ CHECKOUT_ENABLED: "true" }).problems.join(" ");
    expect(joined).not.toMatch(/https?:\/\//);
    expect(joined).not.toMatch(/shpat_|shpss_|token/i);
  });

  it("only reports enabled when everything is present and consistent", () => {
    const status = checkoutStatus(COMPLETE);
    expect(status.problems).toEqual([]);
    expect(status.enabled).toBe(true);
    expect(status.checkoutHost).toBe("your-store.myshopify.com");
  });
});

describe("checkout enablement is still fully gated", () => {
  it("enables only when the flag and every supporting setting agree", () => {
    expect(checkoutStatus({ ...COMPLETE, NEXT_PUBLIC_SITE_URL: "", SITE_URL: "https://marisariveraart.com" }).enabled).toBe(true);
    expect(checkoutStatus({ ...COMPLETE, CHECKOUT_ENABLED: "false" }).enabled).toBe(false);
    expect(checkoutStatus({ ...COMPLETE, CHECKOUT_ENABLED: "TRUE" }).enabled).toBe(false);
  });

  it("does not enable from the flag alone", () => {
    const status = checkoutStatus({ CHECKOUT_ENABLED: "true" });
    expect(status.enabled).toBe(false);
    expect(status.problems.length).toBeGreaterThan(1);
  });

  it("stays disabled on noindexed deployments even with a complete configuration", () => {
    expect(checkoutStatus({ ...COMPLETE, SITE_NOINDEX: "true" }).enabled).toBe(false);
  });
});

describe("checkout host", () => {
  it("defaults to the store domain and normalizes it", () => {
    expect(expectedCheckoutHost({ SHOPIFY_STORE_DOMAIN: "https://Shop.myshopify.com/" })).toBe("shop.myshopify.com");
  });

  it("lets an explicit checkout host win", () => {
    expect(expectedCheckoutHost({ SHOPIFY_STORE_DOMAIN: "a.myshopify.com", SHOPIFY_CHECKOUT_HOST: "checkout.example.com" }))
      .toBe("checkout.example.com");
  });
});

describe("checkout URL allowlist", () => {
  const host = "your-store.myshopify.com";

  it("accepts an https URL on the exact expected host", () => {
    expect(isAllowedCheckoutUrl(`https://${host}/checkouts/abc`, host)).toBe(true);
  });

  it("rejects other hosts, including lookalikes and subdomains", () => {
    for (const url of [
      "https://evil.test/checkouts/abc",
      `https://${host}.evil.test/checkouts/abc`,
      `https://evil.${host}/checkouts/abc`,
    ]) {
      expect(isAllowedCheckoutUrl(url, host)).toBe(false);
    }
  });

  it("rejects non-https schemes", () => {
    expect(isAllowedCheckoutUrl(`http://${host}/checkouts/abc`, host)).toBe(false);
    expect(isAllowedCheckoutUrl(`javascript:alert(1)`, host)).toBe(false);
  });

  it("rejects malformed URLs and an unconfigured host", () => {
    expect(isAllowedCheckoutUrl("not a url", host)).toBe(false);
    expect(isAllowedCheckoutUrl(`https://${host}/checkouts/abc`, null)).toBe(false);
  });
});

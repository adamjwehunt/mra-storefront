import { describe, expect, it } from "vitest";
import imageLoader, { isShopifyCdnUrl, localDerivativeUrl, resolveImageUrl, shopifyCdnUrl } from "./loader";
import { LOCAL_DERIVATIVES } from "./local-derivatives";

const SHOPIFY_SRC = "https://cdn.shopify.com/s/files/1/0765/3631/6076/files/il_fullxfull.123_abc.jpg?v=1783631947";

describe("Shopify CDN resizing", () => {
  it("asks the CDN for the rendered width instead of the full original", () => {
    const url = new URL(shopifyCdnUrl(SHOPIFY_SRC, 400));
    expect(url.searchParams.get("width")).toBe("400");
  });

  it("preserves the media version, without which the CDN redirects", () => {
    expect(new URL(shopifyCdnUrl(SHOPIFY_SRC, 400)).searchParams.get("v")).toBe("1783631947");
  });

  it("replaces a width rather than appending a second one", () => {
    const once = shopifyCdnUrl(SHOPIFY_SRC, 400);
    const twice = shopifyCdnUrl(once, 800);
    expect(new URL(twice).searchParams.getAll("width")).toEqual(["800"]);
  });

  it("rounds fractional widths, since the CDN expects an integer", () => {
    expect(new URL(shopifyCdnUrl(SHOPIFY_SRC, 400.6)).searchParams.get("width")).toBe("401");
  });

  it("only matches the real CDN host", () => {
    expect(isShopifyCdnUrl(SHOPIFY_SRC)).toBe(true);
    expect(isShopifyCdnUrl("https://cdn.shopify.com.evil.test/x.jpg")).toBe(false);
    expect(isShopifyCdnUrl("/images/local.png")).toBe(false);
    expect(isShopifyCdnUrl("not a url")).toBe(false);
  });
});

describe("local derivatives", () => {
  const banner = "/images/brand/marisa-rivera-art-banner.png";

  it("is backed by a generated manifest", () => {
    expect(LOCAL_DERIVATIVES[banner].map((v) => v.width)).toEqual([640, 1024, 1600, 2400]);
  });

  it("registers the artwork widths the raw-art pipeline already produced", () => {
    // The site references the 1600w file; the smaller siblings existed on disk
    // but were never served, so every visitor downloaded the largest one.
    const artwork = "/images/portfolio/approved/artwork-1-1600w.webp";
    expect(LOCAL_DERIVATIVES[artwork].map((v) => v.width)).toEqual([400, 800, 1200, 1600]);
    expect(localDerivativeUrl(artwork, 700)).toBe("/images/portfolio/approved/artwork-1-800w.webp");
    expect(localDerivativeUrl(artwork, 1600)).toBe(artwork);
  });

  it("picks the smallest derivative that covers the requested width", () => {
    expect(localDerivativeUrl(banner, 320)).toBe("/images/brand/marisa-rivera-art-banner-640w.webp");
    expect(localDerivativeUrl(banner, 640)).toBe("/images/brand/marisa-rivera-art-banner-640w.webp");
    expect(localDerivativeUrl(banner, 900)).toBe("/images/brand/marisa-rivera-art-banner-1024w.webp");
  });

  it("never upscales past the largest generated width", () => {
    expect(localDerivativeUrl(banner, 3840)).toBe("/images/brand/marisa-rivera-art-banner-2400w.webp");
  });

  it("leaves images without derivatives untouched", () => {
    expect(localDerivativeUrl("/images/shop/product-unavailable.svg", 400)).toBeNull();
  });
});

describe("loader fallback behaviour", () => {
  // A wrong URL here means a broken image on a live page, so anything the loader
  // does not understand must pass through unchanged.
  it("returns unknown sources unchanged", () => {
    for (const src of ["/images/shop/product-unavailable.svg", "data:image/svg+xml,<svg/>", "https://example.test/a.jpg"]) {
      expect(resolveImageUrl({ src, width: 400 })).toBe(src);
    }
  });

  it("exports a default loader matching the named resolver", () => {
    expect(imageLoader({ src: SHOPIFY_SRC, width: 600 })).toBe(resolveImageUrl({ src: SHOPIFY_SRC, width: 600 }));
  });
});

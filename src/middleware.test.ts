import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { middleware } from "./middleware";

describe("development route request gate", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns a real 404 for dev routes outside development", () => {
    vi.stubEnv("NODE_ENV", "production");
    const response = middleware(new NextRequest("https://site.test/dev/raw-art-review"));
    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("allows the route implementation to run during local development", () => {
    vi.stubEnv("NODE_ENV", "development");
    const response = middleware(new NextRequest("http://localhost:3000/dev/raw-art-review"));
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});

describe("www to apex redirect", () => {
  it("permanently redirects www to the apex, preserving path and query", () => {
    const response = middleware(new NextRequest("https://www.marisariveraart.com/products/x?utm=1"));
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("https://marisariveraart.com/products/x?utm=1");
  });

  it("leaves the apex host untouched", () => {
    const response = middleware(new NextRequest("https://marisariveraart.com/shop"));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.headers.get("location")).toBeNull();
  });
});

describe("archived product handle redirects", () => {
  it("301s an archived handle to the kept product, preserving the query", () => {
    const response = middleware(new NextRequest("https://marisariveraart.com/products/catphomet-art-print-spooky-cat-lover-gift?utm=1"));
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("https://marisariveraart.com/products/catphomet-art-print-baphomet-cat-self-love-art?utm=1");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });

  it("handles a trailing slash and merges with the www redirect in one hop", () => {
    const response = middleware(new NextRequest("https://www.marisariveraart.com/products/cozy-cat-art-print-cabin-scene-illustration/?a=b"));
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("https://marisariveraart.com/products/cozy-cat-art-print-whimsical-cabin-scene?a=b");
  });

  it("leaves kept handles and other paths alone", () => {
    for (const path of ["/products/catphomet-art-print-baphomet-cat-self-love-art", "/products/unknown", "/shop"]) {
      const response = middleware(new NextRequest(`https://marisariveraart.com${path}`));
      expect(response.headers.get("location")).toBeNull();
      expect(response.headers.get("x-middleware-next")).toBe("1");
    }
  });

  it("still rejects probes before redirecting", () => {
    expect(middleware(new NextRequest("https://marisariveraart.com/products/x.php")).status).toBe(404);
  });
});

describe("security headers", () => {
  it("hardens ordinary responses without constraining application resources", () => {
    const response = middleware(new NextRequest("https://marisariveraart.com/shop"));
    expect(response.headers.get("content-security-policy")).toBe("base-uri 'self'; frame-ancestors 'none'; object-src 'none'");
    expect(response.headers.get("permissions-policy")).toBe("camera=(), geolocation=(), microphone=()");
    expect(response.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });

  it("adds HSTS only to the production apex and www HTTPS hosts", () => {
    const apex = middleware(new NextRequest("https://marisariveraart.com/shop"));
    const www = middleware(new NextRequest("https://www.marisariveraart.com/shop"));
    const preview = middleware(new NextRequest("https://storefront-demo-preview.workers.dev/shop"));
    const local = middleware(new NextRequest("http://localhost:3000/shop"));

    expect(apex.headers.get("strict-transport-security")).toBe("max-age=31536000");
    expect(www.headers.get("strict-transport-security")).toBe("max-age=31536000");
    expect(preview.headers.get("strict-transport-security")).toBeNull();
    expect(local.headers.get("strict-transport-security")).toBeNull();
  });

  it("hardens early probe and development-route responses too", () => {
    vi.stubEnv("NODE_ENV", "production");
    const probe = middleware(new NextRequest("https://marisariveraart.com/.env"));
    const developmentRoute = middleware(new NextRequest("https://marisariveraart.com/dev/raw-art-review"));

    expect(probe.headers.get("x-content-type-options")).toBe("nosniff");
    expect(developmentRoute.headers.get("x-content-type-options")).toBe("nosniff");
    vi.unstubAllEnvs();
  });
});

describe("runtime noindex enforcement", () => {
  afterEach(() => vi.unstubAllEnvs());

  // Page metadata is baked when a static route is prerendered, so it reflects
  // the build machine — and one build ships to both Workers. This header is the
  // only thing that reads the *deployed* Worker's SITE_NOINDEX.
  it("noindexes every response on a preview deployment", () => {
    vi.stubEnv("SITE_NOINDEX", "true");
    const response = middleware(new NextRequest("https://storefront-demo-preview.workers.dev/shop"));
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("leaves production responses indexable", () => {
    vi.stubEnv("SITE_NOINDEX", "false");
    const response = middleware(new NextRequest("https://marisariveraart.com/shop"));
    expect(response.headers.get("x-robots-tag")).toBeNull();
  });
});

describe("scanner probe rejection", () => {
  const probes = ["/service/.env", "/server/env.js", "/info.php", "/servers/save.cgi", "/home/test/.netrc", "/insta-compose.yml"];

  for (const path of probes) {
    it(`returns a cheap plain-text 404 for ${path}, revealing nothing`, () => {
      const response = middleware(new NextRequest(`https://marisariveraart.com${path}`));
      expect(response.status).toBe(404);
      expect(response.headers.get("content-type")).toContain("text/plain");
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect(response.headers.get("x-robots-tag")).toBe("noindex");
      expect(response.headers.get("location")).toBeNull(); // not redirected
    });
  }

  it("rejects a probe on the www host without redirecting to apex", () => {
    const response = middleware(new NextRequest("https://www.marisariveraart.com/.env"));
    expect(response.status).toBe(404);
    expect(response.headers.get("location")).toBeNull();
  });

  it("does not intercept ordinary unknown pages (they follow the site 404 policy)", () => {
    const response = middleware(new NextRequest("https://marisariveraart.com/some-unknown-page"));
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(response.status).not.toBe(404);
  });

  it("rejects probes before any catalog/cart/artwork module is imported", async () => {
    // The probe classifier and middleware must not pull in the data layer. If they
    // did, importing middleware would transitively load these heavy modules.
    const catalogSpy = vi.fn();
    vi.doMock("@/lib/catalog", () => { catalogSpy(); return {}; });
    vi.doMock("@/lib/cart", () => { catalogSpy(); return {}; });
    const { middleware: fresh } = await import("./middleware");
    fresh(new NextRequest("https://marisariveraart.com/service/.env"));
    expect(catalogSpy).not.toHaveBeenCalled();
    vi.doUnmock("@/lib/catalog");
    vi.doUnmock("@/lib/cart");
  });
});

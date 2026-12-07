import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { PRODUCTS_REVALIDATE_SECONDS } from "@/lib/catalog/products-loader";
import { PRODUCT_REVALIDATE_SECONDS } from "@/lib/catalog/product-loader";

const read = (path: string) => readFileSync(path, "utf8");

// Next only accepts a literal for `export const revalidate`, so the TTL is
// written twice. These assertions are what keep the two copies honest.
function revalidateLiteral(source: string) {
  const match = source.match(/^export const revalidate = (\d+);/m);
  return match ? Number(match[1]) : null;
}

describe("root layout stays prerenderable", () => {
  const layout = read("src/app/layout.tsx");

  // This is the regression that took production down: a `cookies()` call in the
  // root layout forces EVERY page in the app to render per request. The site
  // rendered 19-228ms of CPU per request against a 10ms limit until it was
  // removed. Nothing request-scoped belongs in this file.
  it("reads no cookies, headers, or other request state", () => {
    expect(layout).not.toMatch(/next\/headers/);
    expect(layout).not.toMatch(/\bcookies\(\)/);
    expect(layout).not.toMatch(/\bheaders\(\)/);
    expect(layout).not.toMatch(/\bconnection\(\)/);
  });

  it("renders the header as a static shell", () => {
    expect(layout).toMatch(/SiteHeaderClient/);
  });

  it("declares no dynamic segment config", () => {
    expect(layout).not.toMatch(/export const dynamic\b/);
  });
});

describe("public catalog routes are cacheable", () => {
  it("caches product pages for the same window as the catalog data", () => {
    const page = read("src/app/products/[handle]/page.tsx");
    expect(revalidateLiteral(page)).toBe(PRODUCT_REVALIDATE_SECONDS);
    // Declaring the hook is what opts the segment into the incremental cache.
    expect(page).toMatch(/export function generateStaticParams/);
  });

  it("caches the sitemap for the same window", () => {
    expect(revalidateLiteral(read("src/app/sitemap.ts"))).toBe(PRODUCTS_REVALIDATE_SECONDS);
  });

  // Category routes read `?page=` so every page of a category is server-rendered
  // with crawlable Previous/Next links (SEO). That makes them per-request renders
  // over the cached catalog read; they must not silently lose the page param.
  it("server-renders paged category routes from the cached catalog read", () => {
    for (const path of ["src/app/[category]/page.tsx", "src/app/shop/category/[handle]/page.tsx", "src/app/shop/(browse)/page.tsx"]) {
      const page = read(path);
      expect(page).toMatch(/getProductsForRoute/);
      expect(page).toMatch(/parsePageParam\(/);
      expect(page).toMatch(/ShopPagination/);
    }
  });

  it("keeps both TTLs in step", () => {
    expect(PRODUCT_REVALIDATE_SECONDS).toBe(PRODUCTS_REVALIDATE_SECONDS);
  });
});

describe("degraded catalog states are never cached", () => {
  // Dynamic APIs (connection(), noStore()) throw DYNAMIC_SERVER_USAGE when an ISR
  // render runs under `next start`, which answered 500. The product page keeps
  // ISR and instead caps an outage render's revalidate window.
  it("keeps a Shopify-unavailable product render out of the 300s ISR window without dynamic APIs", () => {
    const page = read("src/app/products/[handle]/page.tsx");
    expect(page).not.toMatch(/\bconnection\(\)/);
    expect(page).not.toMatch(/unstable_noStore|noStore\(/);
    expect(page).toMatch(/status === "unavailable"[\s\S]{0,900}await outageRevalidateMarker\(\)/);
    expect(page).toMatch(/OUTAGE_REVALIDATE_SECONDS = 1;/);
    expect(page).toMatch(/revalidate: OUTAGE_REVALIDATE_SECONDS/);
  });

  it("never prerenders the sitemap at build time", () => {
    const source = read("src/app/sitemap.ts");
    expect(source.indexOf("await connection()")).toBeGreaterThan(-1);
    expect(source.indexOf("await connection()")).toBeLessThan(source.indexOf("getProductsForRoute()"));
  });
});

describe("per-visitor routes stay dynamic and private", () => {
  it("never prerenders cart status", () => {
    const route = read("src/app/api/cart-status/route.ts");
    expect(route).toMatch(/export const dynamic = "force-dynamic"/);
    expect(route).toMatch(/"Cache-Control": "private, no-store"/);
  });

  it("keeps robots.txt at request time so a preview build cannot be indexed", () => {
    // SITE_NOINDEX is a per-Worker var and one build ships to both Workers.
    expect(read("src/app/robots.ts")).toMatch(/export const dynamic = "force-dynamic"/);
  });
});

describe("policy pages", () => {
  it("render per request over the hourly data-cache read, so an outage fallback is never route-cached", () => {
    const page = read("src/app/policies/[kind]/page.tsx");
    expect(page).toMatch(/PolicyPage[\s\S]{0,200}await connection\(\)/);
    expect(page).not.toMatch(/export const revalidate/);
    expect(read("src/lib/catalog/policy-loader.ts")).toMatch(/POLICY_REVALIDATE_SECONDS = 3600/);
  });

  it("has no route-level loading boundary that would soften unknown kinds into a 200", () => {
    expect(existsSync("src/app/policies/[kind]/loading.tsx")).toBe(false);
    expect(existsSync("src/app/policies/loading.tsx")).toBe(false);
  });
});

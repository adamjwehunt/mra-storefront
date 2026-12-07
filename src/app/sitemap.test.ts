import { describe, expect, it } from "vitest";
import { fixtureCatalog } from "@/lib/catalog/fixture";
import { buildSitemap } from "./sitemap";
import robots from "./robots";

describe("SEO route metadata", () => {
  it("lists the four policy pages at low priority", () => {
    const entries = buildSitemap([]).filter((entry) => entry.url.includes("/policies/"));
    expect(entries.map((entry) => entry.url)).toEqual(["shipping", "returns", "privacy", "terms"].map((kind) => `https://marisariveraart.com/policies/${kind}`));
    expect(entries.every((entry) => entry.priority === 0.2)).toBe(true);
  });
  it("includes canonical static, category, artwork, and product URLs", async () => {
    const products = (await fixtureCatalog.getProducts()).products.slice(0, 1);
    const urls = buildSitemap(products).map((entry) => entry.url);
    expect(urls).toContain("https://marisariveraart.com/"); expect(urls).toContain("https://marisariveraart.com/work"); expect(urls).toContain("https://marisariveraart.com/prints");
    expect(urls).toContain("https://marisariveraart.com/shop/category/prints");
    expect(urls.some((url) => url.includes("/work/artwork-2"))).toBe(true); expect(urls).toContain(`https://marisariveraart.com/products/${products[0].handle}`);
    expect(urls.some((url) => url.includes("?tag="))).toBe(false);
  });
  it("adds lastModified from the Shopify updatedAt value only when it is valid", async () => {
    const [base] = (await fixtureCatalog.getProducts()).products;
    const entries = buildSitemap([{ ...base, handle: "dated", updatedAt: "2026-08-28T23:09:13Z" }, { ...base, handle: "undated", updatedAt: null }, { ...base, handle: "bad", updatedAt: "nope" }]);
    expect(entries.find((entry) => entry.url.endsWith("/products/dated"))?.lastModified).toBe("2026-08-28T23:09:13Z");
    expect(entries.find((entry) => entry.url.endsWith("/products/undated"))).not.toHaveProperty("lastModified");
    expect(entries.find((entry) => entry.url.endsWith("/products/bad"))).not.toHaveProperty("lastModified");
  });
  it("keeps carts and development routes out of crawling", () => { expect(robots().rules).toMatchObject({ disallow: ["/cart", "/dev/"] }); expect(robots().sitemap).toBe("https://marisariveraart.com/sitemap.xml"); });
});

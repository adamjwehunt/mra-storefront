import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { fixtureCatalog } from "./fixture";
import { gridProduct } from "./grid-product";

describe("gridProduct", () => {
  it("drops description fields so grid payloads never carry raw listing links", async () => {
    const { products } = await fixtureCatalog.getProducts();
    const dirty = { ...products[0], description: "Buy at https://www.etsy.com/listing/1", descriptionHtml: '<a href="https://www.etsy.com/listing/1">x</a>' };
    const grid = gridProduct(dirty);
    expect(JSON.stringify(grid)).not.toContain("etsy.com");
    expect(grid.descriptionHtml).toBe("");
    expect(grid.description).toBe("");
    expect(grid.handle).toBe(dirty.handle);
    expect(grid.priceRange).toEqual(dirty.priceRange);
  });
});

describe("grid pages pass only tile fields to the client grid", () => {
  it.each(["src/app/[category]/page.tsx", "src/app/shop/(browse)/page.tsx", "src/app/shop/category/[handle]/page.tsx"])("%s maps products through gridProduct", (path) => {
    expect(readFileSync(path, "utf8")).toMatch(/initialProducts=\{\w+\.map\(gridProduct\)\}/);
  });

  it("the infinite-scroll API maps products through gridProduct", () => {
    expect(readFileSync("src/app/api/shop-products/route.ts", "utf8")).toMatch(/items\.map\(gridProduct\)/);
  });
});

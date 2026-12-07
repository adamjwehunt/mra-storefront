import { describe, expect, it } from "vitest";
import { filterProductsByCategory, filterProductsByTag, getCatalogCategories, getCustomerFacingTags } from "./browse";
import type { CatalogProduct } from "./types";

function product(overrides: Partial<CatalogProduct>): CatalogProduct {
  return {
    id: "product", handle: "product", title: "Product", description: "Description", descriptionHtml: "<p>Description</p>", availableForSale: true,
    productType: "Art Prints", vendor: "Marisa Rivera Art", tags: [], seo: { title: null, description: null }, featuredImage: null, images: [],
    priceRange: { min: { amount: "10", currencyCode: "USD" }, max: { amount: "10", currencyCode: "USD" } }, variants: [], ...overrides,
  };
}

describe("catalog browsing", () => {
  it("builds one collision-free category per normalized product type", () => {
    const products = [product({ id: "1", productType: " Art Prints " }), product({ id: "2", productType: "art prints" }), product({ id: "3", productType: "Stickers" })];
    expect(getCatalogCategories(products)).toEqual([
      { handle: "art-prints", title: "Art Prints", productCount: 2 },
      { handle: "stickers", title: "Stickers", productCount: 1 },
    ]);
    expect(filterProductsByCategory(products, "art-prints")?.products).toHaveLength(2);
  });

  it("filters only customer-facing tags with case-normalized, URL-safe values", () => {
    const products = [
      product({ id: "1", tags: ["Ghost & Moon", "Halloween Art", "Internal Tool"] }),
      product({ id: "2", tags: ["ghost & moon", "Café"] }),
    ];
    expect(getCustomerFacingTags(products[0].tags)).toEqual([{ key: "ghost & moon", label: "Ghost & Moon" }]);
    expect(filterProductsByTag(products, "GHOST & MOON")).toHaveLength(2);
    expect(filterProductsByTag(products, "café")).toHaveLength(1);
    expect(filterProductsByTag(products, "unknown tag")).toEqual([]);
  });
});

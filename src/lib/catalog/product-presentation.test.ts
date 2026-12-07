import { describe, expect, it } from "vitest";
import { productFormat, productSize } from "./product-presentation";
import type { CatalogProduct, CatalogVariant } from "./types";

const price = { amount: "22.00", currencyCode: "USD" };
const product = (overrides: Partial<CatalogProduct> = {}): CatalogProduct => ({
  id: "product", handle: "poberry-print", title: "Poberry Art Print", description: "", descriptionHtml: "", availableForSale: true, productType: "", vendor: "", tags: ["print"], seo: { title: null, description: null }, featuredImage: null, images: [], priceRange: { min: price, max: price }, variants: [], ...overrides,
});
const variant = (overrides: Partial<CatalogVariant> = {}): CatalogVariant => ({ id: "variant", title: "8 x 10 in", availableForSale: true, price, selectedOptions: [{ name: "Format", value: "8 x 10 in" }], image: null, ...overrides });

describe("product presentation", () => {
  it("derives a customer-facing print format without using internal tags in the page", () => {
    expect(productFormat(product())).toBe("Fine Art Print / Giclée");
  });

  it("uses the selected size or a dimensional variant title", () => {
    expect(productSize(variant())).toBe("8 x 10 in");
    expect(productSize(variant({ selectedOptions: [] }))).toBe("8 x 10 in");
  });
});

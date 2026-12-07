import { describe, expect, it } from "vitest";
import { cartLineInputForProduct } from "./product";
import type { CatalogProduct } from "@/lib/catalog";

const money = { amount: "20.00", currencyCode: "USD" };
const baseProduct: CatalogProduct = {
  id: "product", handle: "product", title: "Product", description: "", descriptionHtml: "", availableForSale: true, productType: "", vendor: "", tags: [], seo: { title: null, description: null }, featuredImage: null, images: [], priceRange: { min: money, max: money }, variants: [],
};

describe("cartLineInputForProduct", () => {
  it("maps the single default variant to a cart line", () => {
    const product = { ...baseProduct, variants: [{ id: "default", title: "Default Title", availableForSale: true, price: money, selectedOptions: [{ name: "Title", value: "Default Title" }], image: null }] };
    expect(cartLineInputForProduct(product, {}, 2)).toEqual({ merchandiseId: "default", quantity: 2 });
  });

  it("maps the selected meaningful variant to a cart line", () => {
    const product = { ...baseProduct, variants: [
      { id: "small", title: "Small", availableForSale: true, price: money, selectedOptions: [{ name: "Size", value: "Small" }], image: null },
      { id: "large", title: "Large", availableForSale: true, price: money, selectedOptions: [{ name: "Size", value: "Large" }], image: null },
    ] };
    expect(cartLineInputForProduct(product, { Size: "Large" }, 1)).toEqual({ merchandiseId: "large", quantity: 1 });
  });

  it("rejects a missing selection, unavailable variant, or invalid quantity", () => {
    const product = { ...baseProduct, variants: [{ id: "small", title: "Small", availableForSale: false, price: money, selectedOptions: [{ name: "Size", value: "Small" }], image: null }] };
    expect(cartLineInputForProduct(product, {}, 1)).toBeNull();
    expect(cartLineInputForProduct(product, { Size: "Small" }, 0)).toBeNull();
  });
});

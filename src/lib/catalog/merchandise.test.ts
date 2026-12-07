import { describe, expect, it } from "vitest";
import { merchandiseCategories, getProductsForMerchandiseCategory, getSupportedMerchandiseCategories, productMatchesMerchandiseCategory } from "./merchandise";
import type { CatalogProduct } from "./types";

const money = { amount: "4.00", currencyCode: "USD" };

function product(title: string, handle = title.toLowerCase().replace(/[^a-z]+/g, "-")): CatalogProduct {
  return { id: handle, handle, title, description: "", descriptionHtml: "", availableForSale: true, productType: "", vendor: "", tags: [], seo: { title: null, description: null }, featuredImage: null, images: [], priceRange: { min: money, max: money }, variants: [] };
}

describe("merchandise categories", () => {
  it("derives customer-facing categories from existing product language", () => {
    const products = [product("Moonlit Art Print"), product("Ghost Cat Vinyl Sticker"), product("Pumpkin Enamel Pin"), product("Autumn Greeting Card")];
    expect(getSupportedMerchandiseCategories(products).map((category) => category.handle)).toEqual(["prints", "stickers", "pins", "cards"]);
    expect(getProductsForMerchandiseCategory(products, "stickers").map((item) => item.title)).toEqual(["Ghost Cat Vinyl Sticker"]);
  });

  it("uses titles, handles, tags, product type, and variant clues without changing Shopify data", () => {
    const taggedProduct = { ...product("Moonlit Thing", "moonlit-decal"), tags: ["small goods"], variants: [{ id: "v", title: "Vinyl sticker", availableForSale: true, price: money, selectedOptions: [], image: null }] };
    expect(productMatchesMerchandiseCategory(taggedProduct, { handle: "stickers", title: "Stickers", intro: "" })).toBe(true);
    expect(getProductsForMerchandiseCategory([product("Original painting")], "pins")).toEqual([]);
  });
});

describe("merchandise category intros", () => {
  it("keeps every intro to 30 words or fewer", () => {
    for (const category of merchandiseCategories) expect(category.intro.split(/\s+/).length).toBeLessThanOrEqual(30);
  });
});

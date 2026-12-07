import { describe, expect, it } from "vitest";
import { selectRelatedProducts } from "./related-products";
import type { CatalogProduct } from "./types";

function make(handle: string, title: string, tags: string[] = [], availableForSale = true): CatalogProduct {
  return {
    id: handle, handle, title, description: "", descriptionHtml: "", availableForSale, productType: "", vendor: "", tags, seo: { title: null, description: null }, featuredImage: null, images: [],
    priceRange: { min: { amount: "10", currencyCode: "USD" }, max: { amount: "10", currencyCode: "USD" } }, variants: [],
  };
}

describe("selectRelatedProducts", () => {
  const current = make("moon-cat-art-print", "Moon Cat Art Print", ["cat", "moon", "night"]);

  it("keeps to the same category, excluding the current product and sold-out items", () => {
    const catalog = [current, make("a-art-print", "A Art Print"), make("b-art-print", "B Art Print", [], false), make("moth-sticker", "Moth Sticker", ["cat"])];
    expect(selectRelatedProducts(current, catalog).map((p) => p.handle)).toEqual(["a-art-print"]);
  });

  it("ranks by shared tags, then title, regardless of catalog order", () => {
    const one = make("z-art-print", "Z Art Print", ["cat"]);
    const two = make("y-art-print", "Y Art Print", ["Cat", "MOON"]);
    const none = make("a-art-print", "A Art Print");
    const none2 = make("b-art-print", "B Art Print");
    const forward = selectRelatedProducts(current, [none2, one, none, two]).map((p) => p.handle);
    expect(forward).toEqual(["y-art-print", "z-art-print", "a-art-print", "b-art-print"]);
    expect(selectRelatedProducts(current, [two, none, none2, one]).map((p) => p.handle)).toEqual(forward);
  });

  it("limits to four by default", () => {
    const catalog = ["a", "b", "c", "d", "e", "f"].map((l) => make(`${l}-art-print`, `${l} Art Print`));
    expect(selectRelatedProducts(current, catalog)).toHaveLength(4);
    expect(selectRelatedProducts(current, catalog, 2)).toHaveLength(2);
  });

  it("returns nothing for products outside the merchandise categories", () => {
    const sunCatcher = make("moon-sun-catcher", "Moon Sun Catcher");
    expect(selectRelatedProducts(sunCatcher, [sunCatcher, make("x-sun-catcher", "X Sun Catcher")])).toEqual([]);
  });
});

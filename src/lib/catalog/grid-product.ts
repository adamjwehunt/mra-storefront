import type { CatalogProduct } from "./types";

/**
 * Just the fields a shop grid tile renders. Grid components are client
 * components, so everything passed to them is serialized into the page's RSC
 * payload; descriptions (which can carry raw marketplace links), galleries and
 * variants are left out. A tile needs title, handle, price, image and
 * availability only.
 */
export function gridProduct(product: CatalogProduct): CatalogProduct {
  return {
    ...product,
    description: "",
    descriptionHtml: "",
    seo: { title: null, description: null },
    images: [],
    variants: [],
  };
}

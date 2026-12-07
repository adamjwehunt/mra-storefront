import { getProductMerchandiseCategory } from "./merchandise";
import { displayProductTitle } from "./display-titles";
import type { CatalogProduct } from "./types";

export const RELATED_PRODUCTS_LIMIT = 4;

function tagSet(product: CatalogProduct) {
  return new Set(product.tags.map((tag) => tag.trim().toLowerCase()).filter(Boolean));
}

/**
 * Other in-stock products from the same merchandise category, most shared tags
 * first. Ties fall back to title then handle so the order never depends on the
 * catalog's own ordering. Products outside any category get no related row.
 */
export function selectRelatedProducts(current: CatalogProduct, catalog: CatalogProduct[], limit: number = RELATED_PRODUCTS_LIMIT) {
  const category = getProductMerchandiseCategory(current);
  if (!category) return [];
  const currentTags = tagSet(current);
  return catalog
    .filter((product) => product.handle !== current.handle && product.availableForSale && getProductMerchandiseCategory(product)?.handle === category.handle)
    .map((product) => ({ product, shared: [...tagSet(product)].filter((tag) => currentTags.has(tag)).length }))
    .sort((a, b) => b.shared - a.shared || displayProductTitle(a.product).localeCompare(displayProductTitle(b.product)) || a.product.handle.localeCompare(b.product.handle))
    .slice(0, limit)
    .map(({ product }) => product);
}

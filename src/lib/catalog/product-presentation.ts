import type { CatalogProduct, CatalogVariant } from "./types";

export function productSize(variant: CatalogVariant | null) {
  if (!variant) return null;
  const option = variant.selectedOptions.find(({ name }) => /size|format|dimension/i.test(name));
  if (option?.value) return option.value;
  return /\d+(?:\.\d+)?\s*(?:x|×)\s*\d+(?:\.\d+)?/i.test(variant.title) ? variant.title : null;
}

export function productFormat(product: CatalogProduct) {
  const description = [product.title, product.productType, ...product.tags].join(" ");
  if (/\b(?:art\s+)?print|\bgicl[ée]e?\b/i.test(description)) return "Fine Art Print / Giclée";
  if (/\b(?:vinyl\s+)?sticker|\bdecal\b/i.test(description)) return "Vinyl Sticker";
  if (/\b(?:enamel\s+)?pin\b/i.test(description)) return "Enamel Pin";
  if (/\b(?:greeting\s+)?card|\bpostcard\b/i.test(description)) return "Art Card";
  return product.productType || "Artwork";
}

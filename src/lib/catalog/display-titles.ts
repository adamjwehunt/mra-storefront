import type { CatalogProduct } from "./types";

// This is intentionally a website-only presentation layer. Shopify titles stay
// untouched for SEO, fulfillment, and any future catalog-management workflow.
export const productDisplayTitleOverrides: Record<string, string> = {
  "autumn-cat-art-print-poberry-on-oak-leaves": "Poberry on Oak Leaves",
};

const SIZE = String.raw`\d+(?:\.\d+)?\s*[x×]\s*\d+(?:\.\d+)?(?:\s*(?:in(?:ch(?:es)?)?\b|"))?`;
const PARENTHESIZED_SIZE = new RegExp(String.raw`\s*[(\[]\s*${SIZE}\s*[)\]]`, "gi");
const BARE_SIZE = new RegExp(String.raw`(?<![\w.])${SIZE}(?!\w)`, "gi");

/**
 * Each art print is one product with Size as a variant option, so a size baked
 * into a legacy title ("(8x10)", "- 8x10 Matte Finish", "… 5x7") is noise.
 */
export function stripSizeFromTitle(title: string) {
  const stripped = title
    .replace(PARENTHESIZED_SIZE, " ")
    .replace(BARE_SIZE, " ")
    .replace(/\s+/g, " ")
    .replace(/\s+([,:])/g, "$1")
    .replace(/(?:\s*[:|,–—-])+\s*$/, "")
    .replace(/^\s*[:|,–—-]+\s*/, "")
    .trim();
  return stripped || title;
}

export function displayProductTitle(product: Pick<CatalogProduct, "handle" | "title">) {
  return productDisplayTitleOverrides[product.handle] || stripSizeFromTitle(product.title);
}

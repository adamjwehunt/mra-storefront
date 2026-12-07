import { selectedVariant, type CatalogProduct } from "@/lib/catalog";
import type { SelectedOptions } from "@/lib/catalog/variants";
import type { CartLineInput } from "./types";

export const MAX_CART_QUANTITY = 10;

export function cartLineInputForProduct(product: CatalogProduct, selection: SelectedOptions, quantity: number): CartLineInput | null {
  const variant = selectedVariant(product.variants, selection);
  if (!variant || !product.availableForSale || !variant.availableForSale || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_CART_QUANTITY) return null;
  return { merchandiseId: variant.id, quantity };
}

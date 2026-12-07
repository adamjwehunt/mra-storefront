import type { CatalogImage, Money } from "./types";

export const PRODUCT_IMAGE_FALLBACK = "/images/shop/product-unavailable.svg";

export function formatMoney(money: Money) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: money.currencyCode,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(money.amount));
}

export function formatPriceRange(priceRange: { min: Money; max: Money }) {
  const min = formatMoney(priceRange.min);
  return min === formatMoney(priceRange.max) ? min : `${min} - ${formatMoney(priceRange.max)}`;
}

export function getProductImage(image: CatalogImage | null) {
  return image ?? { url: PRODUCT_IMAGE_FALLBACK, alt: "Product image unavailable." };
}

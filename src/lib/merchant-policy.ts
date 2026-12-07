import type { CatalogProduct } from "@/lib/catalog/types";
import { getProductMerchandiseCategory } from "@/lib/catalog/merchandise";
import { absoluteUrl } from "@/lib/site";

// Mirrors the published Shopify policies (/policies/shipping, /policies/returns).
// Free shipping at $70+ is not expressible per offer; Merchant Center holds it.
const STANDARD_SHIPPING_USD = "8.00";

export function buildShippingDetails() {
  return {
    "@type": "OfferShippingDetails",
    shippingRate: { "@type": "MonetaryAmount", value: STANDARD_SHIPPING_USD, currency: "USD" },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: { "@type": "QuantitativeValue", minValue: 3, maxValue: 5, unitCode: "DAY" },
      transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 5, unitCode: "DAY" },
    },
  };
}

/** Return policy by product type, or null where the store has no stated policy (sun catchers, dolls, tattoo tickets). */
export function buildMerchantReturnPolicy(product: CatalogProduct) {
  const category = getProductMerchandiseCategory(product)?.handle;
  if (!category) return null;
  const base = { "@type": "MerchantReturnPolicy", applicableCountry: "US", merchantReturnLink: absoluteUrl("/policies/returns") };
  if (category === "prints") return { ...base, returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted" };
  return {
    ...base,
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: 14,
    returnMethod: "https://schema.org/ReturnByMail",
    returnFees: "https://schema.org/ReturnShippingFees",
  };
}

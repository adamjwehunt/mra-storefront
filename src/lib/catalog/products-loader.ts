import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getCatalogAdapter } from "./index";
import { CATALOG_ALL_CACHE_KEY } from "./cache-keys";
import type { CatalogProductsResult } from "./types";

export const PRODUCTS_REVALIDATE_SECONDS = 300;

class StorefrontUnavailableError extends Error {
  constructor(readonly messageForPage: string | undefined) {
    super(messageForPage ?? "The Shopify storefront is temporarily unavailable.");
  }
}

async function readProducts(): Promise<CatalogProductsResult> {
  const result = await getCatalogAdapter().getProducts();
  // Unavailable results throw so outages are never cached as the catalog.
  if (result.status === "unavailable") throw new StorefrontUnavailableError(result.message);
  return result;
}

const revalidatedProducts = unstable_cache(
  () => readProducts(),
  [CATALOG_ALL_CACHE_KEY],
  { revalidate: PRODUCTS_REVALIDATE_SECONDS },
);

// React request memoization shares one lookup across layout, page, and metadata.
const loadCachedProducts = cache(async (): Promise<CatalogProductsResult> => {
  try {
    return await revalidatedProducts();
  } catch (error) {
    if (error instanceof StorefrontUnavailableError) {
      return { source: "shopify", status: "unavailable", products: [], message: error.messageForPage };
    }
    throw error;
  }
});

/** Shared 5-minute-cached catalog read for every product-listing surface. */
export function getProductsForRoute() {
  return loadCachedProducts();
}

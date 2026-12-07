import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getCatalogAdapter } from "./index";
import { normalizeProductHandle } from "./shopify";
import { catalogProductCacheKey } from "./cache-keys";
import type { CatalogProductResult } from "./types";

export const PRODUCT_REVALIDATE_SECONDS = 300;

class StorefrontUnavailableError extends Error {
  constructor(readonly messageForPage: string | undefined) {
    super(messageForPage ?? "The Shopify storefront is temporarily unavailable.");
  }
}

/** A handle Shopify has no product for. Thrown so the miss is never persisted. */
class ProductNotFoundError extends Error {}

async function readProduct(handle: string): Promise<CatalogProductResult> {
  const result = await getCatalogAdapter().getProduct(handle);
  // Unavailable results throw so outages are never cached as the catalog.
  if (result.status === "unavailable") throw new StorefrontUnavailableError(result.message);
  // Negative results stay out of the cache too: a product published a minute
  // from now must not keep 404ing for the rest of the revalidate window.
  if (!result.product) throw new ProductNotFoundError();
  return result;
}

function revalidatedProduct(normalizedHandle: string) {
  return unstable_cache(
    () => readProduct(normalizedHandle),
    [catalogProductCacheKey(normalizedHandle)],
    { revalidate: PRODUCT_REVALIDATE_SECONDS },
  )();
}

function missingProduct(): CatalogProductResult {
  return { source: getCatalogAdapter().source, status: "ready", product: null };
}

// React request memoization shares the metadata and page lookup for one RSC render.
const loadCachedProduct = cache(async (handle: string): Promise<CatalogProductResult> => {
  // Normalize before the key is built, so `/products/Foo` and `/products/foo`
  // share one entry rather than two. Anything that is not a well-formed handle
  // cannot exist in Shopify, so it is rejected here — that keeps malformed URLs
  // from reaching the Storefront API or creating cache entries at all.
  const normalizedHandle = normalizeProductHandle(handle);
  if (!normalizedHandle) return missingProduct();

  try {
    return await revalidatedProduct(normalizedHandle);
  } catch (error) {
    if (error instanceof ProductNotFoundError) return missingProduct();
    if (error instanceof StorefrontUnavailableError) {
      return { source: "shopify", status: "unavailable", product: null, message: error.messageForPage };
    }
    throw error;
  }
});

export function getProductForRoute(handle: string) {
  return loadCachedProduct(handle);
}

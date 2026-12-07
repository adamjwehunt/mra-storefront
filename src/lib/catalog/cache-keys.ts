/**
 * Cache keys for persisted Shopify catalog reads.
 *
 * Versioned on purpose. The adapter already scopes every entry by build id, so a
 * deploy cannot serve the previous release's data — but the version lets us
 * retire entries deliberately (a change to the cached *shape*, or a bad write we
 * do not want to wait out) without depending on a deploy or a TTL.
 *
 * Bump CATALOG_CACHE_VERSION whenever the cached value's shape changes.
 */
export const CATALOG_CACHE_VERSION = "v1";

const NAMESPACE = `mra:${CATALOG_CACHE_VERSION}:catalog`;

/** The whole-catalog read shared by every listing surface. */
export const CATALOG_ALL_CACHE_KEY = `${NAMESPACE}:all`;

/**
 * A single product. `handle` must already be normalized, so `/products/Foo` and
 * `/products/foo` resolve to one entry instead of two.
 */
export function catalogProductCacheKey(normalizedHandle: string) {
  return `${NAMESPACE}:product:${normalizedHandle}`;
}

/** Shop policies (shipping, returns, privacy, terms) read in one Storefront query. */
export const SHOP_POLICIES_CACHE_KEY = `${NAMESPACE}:policies`;
export const SHOP_POLICIES_CACHE_TAG = "shop-policies";

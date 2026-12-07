import { fixtureCatalog } from "./fixture";
import { createShopifyStorefrontCatalog, type ShopifyStorefrontConfig } from "./shopify";
import type { CatalogAdapter, CatalogProductResult, CatalogProductsResult } from "./types";
import { rawArtworkRecords } from "@/lib/artwork/approved-artwork";
import { applyArtworkOverride } from "@/lib/artwork/overrides";

export * from "./format";
export * from "./display-titles";
export * from "./browse";
export * from "./types";
export * from "./variants";
export * from "./merchandise";

type CatalogEnvironment = Record<string, string | undefined>;

const unconfiguredShopifyCatalog: CatalogAdapter = {
  source: "shopify",
  async getProducts(): Promise<CatalogProductsResult> {
    return { source: "shopify", status: "unavailable", products: [], message: "Shopify Storefront API is not configured for this environment." };
  },
  async getProduct(): Promise<CatalogProductResult> {
    return { source: "shopify", status: "unavailable", product: null, message: "Shopify Storefront API is not configured for this environment." };
  },
};

export function getStorefrontConfig(environment: CatalogEnvironment): ShopifyStorefrontConfig | null {
  const storeDomain = environment.SHOPIFY_STORE_DOMAIN?.trim();
  const privateAccessToken = environment.SHOPIFY_STOREFRONT_PRIVATE_ACCESS_TOKEN?.trim();
  if (!storeDomain || !privateAccessToken) return null;
  return { storeDomain, privateAccessToken, apiVersion: environment.SHOPIFY_STOREFRONT_API_VERSION?.trim() || undefined };
}

export function getCatalogAdapter(environment: CatalogEnvironment = process.env): CatalogAdapter {
  const selection = environment.CATALOG_SOURCE ?? "auto";
  let adapter: CatalogAdapter;
  if (selection === "fixture") adapter = fixtureCatalog;
  else {
    const config = getStorefrontConfig(environment);
    if (config) adapter = createShopifyStorefrontCatalog(config);
    else adapter = selection === "shopify" ? unconfiguredShopifyCatalog : fixtureCatalog;
  }

  return {
    source: adapter.source,
    async getProducts() {
      const result = await adapter.getProducts();
      return { ...result, products: result.products.map((product) => applyArtworkOverride(product, rawArtworkRecords)) };
    },
    async getProduct(handle) {
      const result = await adapter.getProduct(handle);
      return { ...result, product: result.product ? applyArtworkOverride(result.product, rawArtworkRecords) : null };
    },
  };
}

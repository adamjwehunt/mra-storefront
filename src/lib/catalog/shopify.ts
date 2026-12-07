import type {
  CatalogAdapter,
  CatalogImage,
  CatalogProduct,
  CatalogProductResult,
  CatalogProductsResult,
  CatalogVariant,
  Money,
} from "./types";

export const STOREFRONT_API_VERSION = "2026-07";
export const STOREFRONT_REQUEST_TIMEOUT_MS = 12_000;

export type ShopifyStorefrontConfig = {
  storeDomain: string;
  privateAccessToken: string;
  apiVersion?: string;
};

type ShopifyImage = { url: string; altText: string | null; width: number | null; height: number | null };
type ShopifyMoney = { amount: string; currencyCode: string };
export type ShopifyProduct = {
  id: string;
  handle: string;
  title: string;
  description: string;
  descriptionHtml: string;
  availableForSale: boolean;
  updatedAt?: string | null;
  productType: string;
  vendor: string;
  tags?: string[];
  seo?: { title: string | null; description: string | null };
  featuredImage: ShopifyImage | null;
  images?: { nodes?: ShopifyImage[] };
  priceRange: { minVariantPrice: ShopifyMoney; maxVariantPrice: ShopifyMoney };
  variants?: { nodes?: Array<{ id: string; title: string; availableForSale: boolean; price: ShopifyMoney; selectedOptions?: Array<{ name: string; value: string }>; image: ShopifyImage | null }> };
};

type ShopifyGraphqlResponse<T> = { data?: T; errors?: Array<{ message?: string }> };
type FetchImplementation = typeof fetch;

const PRODUCT_FIELDS = `
  id
  handle
  title
  description
  descriptionHtml
  availableForSale
  updatedAt
  productType
  vendor
  tags
  seo { title description }
  featuredImage { url altText width height }
  images(first: 20) { nodes { url altText width height } }
  priceRange { minVariantPrice { amount currencyCode } maxVariantPrice { amount currencyCode } }
  variants(first: 50) {
    nodes { id title availableForSale price { amount currencyCode } selectedOptions { name value } image { url altText width height } }
  }
`;

export const PRODUCTS_QUERY = `
  query Products($first: Int!) {
    products(first: $first, sortKey: TITLE) { nodes { ${PRODUCT_FIELDS} } }
  }
`;

export const PRODUCT_BY_HANDLE_QUERY = `
  query ProductByHandle($handle: String!) {
    product(handle: $handle) { ${PRODUCT_FIELDS} }
  }
`;

export type ShopPolicy = { title: string; handle: string; body: string; url: string };
export type ShopPolicies = { privacy: ShopPolicy | null; refund: ShopPolicy | null; shipping: ShopPolicy | null; terms: ShopPolicy | null };
type ShopifyShopPolicy = { title?: string | null; handle?: string | null; body?: string | null; url?: string | null } | null;

export const SHOP_POLICIES_QUERY = `
  query ShopPolicies {
    shop {
      privacyPolicy { title handle body url }
      refundPolicy { title handle body url }
      shippingPolicy { title handle body url }
      termsOfService { title handle body url }
    }
  }
`;

function mapShopPolicy(policy: ShopifyShopPolicy | undefined): ShopPolicy | null {
  if (!policy || typeof policy.title !== "string" || typeof policy.body !== "string" || !policy.body.trim()) return null;
  return { title: policy.title, handle: policy.handle ?? "", body: policy.body, url: policy.url ?? "" };
}

function mapMoney(money: ShopifyMoney): Money {
  const amount = Number(money?.amount);
  if (!Number.isFinite(amount) || amount < 0 || !/^[A-Z]{3}$/.test(money?.currencyCode ?? "")) {
    throw new Error("Storefront returned invalid money data");
  }
  return { amount: money.amount, currencyCode: money.currencyCode };
}

function mapImage(image: ShopifyImage | null, title: string): CatalogImage | null {
  if (!image || typeof image.url !== "string" || !image.url.trim()) return null;
  const dimension = (value: number | null) => Number.isFinite(value) && Number(value) > 0 ? Number(value) : null;
  return { url: image.url, alt: image.altText?.trim() || title, width: dimension(image.width), height: dimension(image.height) };
}

export function mapShopifyProduct(product: ShopifyProduct): CatalogProduct {
  const seenImageUrls = new Set<string>();
  const images = (product.images?.nodes ?? [])
    .map((image) => mapImage(image, product.title))
    .filter((image): image is CatalogImage => {
      if (!image || seenImageUrls.has(image.url)) return false;
      seenImageUrls.add(image.url);
      return true;
    });
  const featuredImage = mapImage(product.featuredImage, product.title) ?? images[0] ?? null;
  const variants: CatalogVariant[] = (product.variants?.nodes ?? []).map((variant) => ({
    id: variant.id,
    title: variant.title,
    availableForSale: variant.availableForSale,
    price: mapMoney(variant.price),
    selectedOptions: variant.selectedOptions ?? [],
    image: mapImage(variant.image, product.title),
  }));

  return {
    id: product.id,
    handle: product.handle,
    title: product.title,
    description: product.description,
    descriptionHtml: product.descriptionHtml,
    availableForSale: product.availableForSale,
    updatedAt: product.updatedAt ?? null,
    productType: product.productType,
    vendor: product.vendor,
    tags: product.tags ?? [],
    seo: product.seo ?? { title: null, description: null },
    featuredImage,
    images,
    priceRange: { min: mapMoney(product.priceRange.minVariantPrice), max: mapMoney(product.priceRange.maxVariantPrice) },
    variants,
  };
}

function normalizedDomain(domain: string) {
  return domain.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

export function normalizeProductHandle(handle: string) {
  const normalized = handle.trim().toLowerCase();
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalized) ? normalized : null;
}

export class ShopifyStorefrontCatalog implements CatalogAdapter {
  source = "shopify" as const;

  constructor(
    private readonly config: ShopifyStorefrontConfig,
    private readonly fetchImplementation: FetchImplementation = fetch,
  ) {}

  async getProducts(): Promise<CatalogProductsResult> {
    try {
      const data = await this.request<{ products: { nodes: ShopifyProduct[] } }>(PRODUCTS_QUERY, { first: 250 });
      const products = data.products.nodes.map(mapShopifyProduct);
      const handles = products.map((product) => product.handle);
      if (new Set(handles).size !== handles.length) throw new Error("Storefront returned duplicate product handles");
      return {
        source: this.source,
        status: products.length ? "ready" : "empty",
        products,
        message: products.length ? undefined : "No products are currently visible through the Shopify storefront.",
      };
    } catch {
      return this.unavailableProducts();
    }
  }

  async getProduct(handle: string): Promise<CatalogProductResult> {
    const normalizedHandle = normalizeProductHandle(handle);
    if (!normalizedHandle) return { source: this.source, status: "ready", product: null };
    try {
      const data = await this.request<{ product: ShopifyProduct | null }>(PRODUCT_BY_HANDLE_QUERY, { handle: normalizedHandle });
      return { source: this.source, status: "ready", product: data.product ? mapShopifyProduct(data.product) : null };
    } catch {
      return { source: this.source, status: "unavailable", product: null, message: "The Shopify storefront is temporarily unavailable." };
    }
  }

  /** Read-only shop policies. Throws on any Storefront failure so callers can avoid caching an outage. */
  async getShopPolicies(): Promise<ShopPolicies> {
    const data = await this.request<{ shop: Record<"privacyPolicy" | "refundPolicy" | "shippingPolicy" | "termsOfService", ShopifyShopPolicy> | null }>(SHOP_POLICIES_QUERY, {});
    if (!data.shop) throw new Error("Storefront returned no shop");
    return {
      privacy: mapShopPolicy(data.shop.privacyPolicy),
      refund: mapShopPolicy(data.shop.refundPolicy),
      shipping: mapShopPolicy(data.shop.shippingPolicy),
      terms: mapShopPolicy(data.shop.termsOfService),
    };
  }

  private unavailableProducts(): CatalogProductsResult {
    return { source: this.source, status: "unavailable", products: [], message: "The Shopify storefront is temporarily unavailable." };
  }

  private async request<T>(query: string, variables: Record<string, unknown>): Promise<T> {
    const endpoint = `https://${normalizedDomain(this.config.storeDomain)}/api/${this.config.apiVersion ?? STOREFRONT_API_VERSION}/graphql.json`;
    const response = await this.fetchImplementation(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Shopify-Storefront-Private-Token": this.config.privateAccessToken,
      },
      signal: AbortSignal.timeout(STOREFRONT_REQUEST_TIMEOUT_MS),
      body: JSON.stringify({ query, variables }),
    });
    if (!response.ok) throw new Error("Storefront API request failed");
    const payload = (await response.json()) as ShopifyGraphqlResponse<T>;
    if (payload.errors?.length || !payload.data) throw new Error("Storefront API returned an error");
    return payload.data;
  }
}

export function createShopifyStorefrontCatalog(config: ShopifyStorefrontConfig, fetchImplementation?: FetchImplementation) {
  return new ShopifyStorefrontCatalog(config, fetchImplementation);
}

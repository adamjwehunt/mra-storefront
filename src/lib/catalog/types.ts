export type CatalogSource = "fixture" | "shopify";
export type CatalogStatus = "ready" | "empty" | "unavailable";

export type Money = {
  amount: string;
  currencyCode: string;
};

export type CatalogImage = {
  url: string;
  alt: string;
  width?: number | null;
  height?: number | null;
};

export type CatalogVariant = {
  id: string;
  title: string;
  availableForSale: boolean;
  price: Money;
  selectedOptions: Array<{ name: string; value: string }>;
  image: CatalogImage | null;
};

export type CatalogProduct = {
  id: string;
  handle: string;
  title: string;
  description: string;
  descriptionHtml: string;
  availableForSale: boolean;
  /** ISO timestamp of the last Shopify change (Storefront `updatedAt`); used for sitemap lastmod. */
  updatedAt?: string | null;
  productType: string;
  vendor: string;
  tags: string[];
  seo: { title: string | null; description: string | null };
  featuredImage: CatalogImage | null;
  images: CatalogImage[];
  priceRange: { min: Money; max: Money };
  variants: CatalogVariant[];
};

export type CatalogProductsResult = {
  source: CatalogSource;
  status: CatalogStatus;
  products: CatalogProduct[];
  message?: string;
};

export type CatalogProductResult = {
  source: CatalogSource;
  status: CatalogStatus;
  product: CatalogProduct | null;
  message?: string;
};

export type CatalogAdapter = {
  source: CatalogSource;
  getProducts(): Promise<CatalogProductsResult>;
  getProduct(handle: string): Promise<CatalogProductResult>;
};

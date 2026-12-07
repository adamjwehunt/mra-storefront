import type { CatalogAdapter, CatalogProduct } from "./types";

const fixtureProducts: CatalogProduct[] = [
  {
    id: "fixture-ghost-garden-art-print",
    handle: "ghost-garden-art-print",
    title: "Ghost Garden Art Print",
    description:
      "A local-only fixture for the storefront build. Product data will be replaced by Shopify Storefront API reads when publication is approved.",
    descriptionHtml: "<p>A local-only fixture for the storefront build. Product data will be replaced by Shopify Storefront API reads when publication is approved.</p>",
    availableForSale: false,
    productType: "Prints",
    vendor: "Marisa Rivera Art",
    tags: ["fixture", "print"],
    seo: { title: null, description: null },
    featuredImage: { url: "/images/placeholders/product-frame.svg", alt: "Product image placeholder." },
    images: [{ url: "/images/placeholders/product-frame.svg", alt: "Product image placeholder." }],
    priceRange: { min: { amount: "20.00", currencyCode: "USD" }, max: { amount: "20.00", currencyCode: "USD" } },
    variants: [
      { id: "fixture-ghost-5x7", title: "5 x 7 in", availableForSale: false, price: { amount: "20.00", currencyCode: "USD" }, selectedOptions: [{ name: "Format", value: "5 x 7 in" }], image: null },
      { id: "fixture-ghost-8x10", title: "8 x 10 in", availableForSale: false, price: { amount: "20.00", currencyCode: "USD" }, selectedOptions: [{ name: "Format", value: "8 x 10 in" }], image: null },
    ],
  },
  {
    id: "fixture-moon-cat-art-print",
    handle: "moon-cat-art-print",
    title: "Moon Cat Art Print",
    description:
      "A local-only fixture for the storefront build. Product data will be replaced by Shopify Storefront API reads when publication is approved.",
    descriptionHtml: "<p>A local-only fixture for the storefront build. Product data will be replaced by Shopify Storefront API reads when publication is approved.</p>",
    availableForSale: false,
    productType: "Prints",
    vendor: "Marisa Rivera Art",
    tags: ["fixture", "print"],
    seo: { title: null, description: null },
    featuredImage: { url: "/images/placeholders/product-frame.svg", alt: "Product image placeholder." },
    images: [{ url: "/images/placeholders/product-frame.svg", alt: "Product image placeholder." }],
    priceRange: { min: { amount: "20.00", currencyCode: "USD" }, max: { amount: "20.00", currencyCode: "USD" } },
    variants: [
      { id: "fixture-moon-cat-5x7", title: "5 x 7 in", availableForSale: false, price: { amount: "20.00", currencyCode: "USD" }, selectedOptions: [{ name: "Format", value: "5 x 7 in" }], image: null },
      { id: "fixture-moon-cat-8x10", title: "8 x 10 in", availableForSale: false, price: { amount: "20.00", currencyCode: "USD" }, selectedOptions: [{ name: "Format", value: "8 x 10 in" }], image: null },
    ],
  },
  {
    id: "fixture-pumpkin-field-art-print",
    handle: "pumpkin-field-art-print",
    title: "Pumpkin Field Art Print",
    description:
      "A local-only fixture for the storefront build. Product data will be replaced by Shopify Storefront API reads when publication is approved.",
    descriptionHtml: "<p>A local-only fixture for the storefront build. Product data will be replaced by Shopify Storefront API reads when publication is approved.</p>",
    availableForSale: false,
    productType: "Prints",
    vendor: "Marisa Rivera Art",
    tags: ["fixture", "print"],
    seo: { title: null, description: null },
    featuredImage: { url: "/images/placeholders/product-frame.svg", alt: "Product image placeholder." },
    images: [{ url: "/images/placeholders/product-frame.svg", alt: "Product image placeholder." }],
    priceRange: { min: { amount: "20.00", currencyCode: "USD" }, max: { amount: "20.00", currencyCode: "USD" } },
    variants: [{ id: "fixture-pumpkin-field-8x10", title: "8 x 10 in", availableForSale: false, price: { amount: "20.00", currencyCode: "USD" }, selectedOptions: [{ name: "Format", value: "8 x 10 in" }], image: null }],
  },
  {
    id: "fixture-little-moth-sticker",
    handle: "little-moth-sticker",
    title: "Little Moth Sticker",
    description: "A local-only product fixture. It is not connected to Shopify.",
    descriptionHtml: "<p>A local-only product fixture. It is not connected to Shopify.</p>",
    availableForSale: false,
    productType: "Stickers",
    vendor: "Marisa Rivera Art",
    tags: ["fixture", "sticker"],
    seo: { title: null, description: null },
    featuredImage: { url: "/images/placeholders/product-frame.svg", alt: "Product image placeholder." },
    images: [{ url: "/images/placeholders/product-frame.svg", alt: "Product image placeholder." }],
    priceRange: { min: { amount: "4.00", currencyCode: "USD" }, max: { amount: "4.00", currencyCode: "USD" } },
    variants: [{ id: "fixture-little-moth", title: "Single sticker", availableForSale: false, price: { amount: "4.00", currencyCode: "USD" }, selectedOptions: [], image: null }],
  },
];

export function getFixtureProduct(handle: string) {
  return fixtureProducts.find((product) => product.handle === handle) ?? null;
}

export const fixtureCatalog: CatalogAdapter = {
  source: "fixture",
  async getProducts() {
    return { source: "fixture", status: fixtureProducts.length ? "ready" : "empty", products: fixtureProducts };
  },
  async getProduct(handle) {
    return { source: "fixture", status: "ready", product: getFixtureProduct(handle) };
  },
};

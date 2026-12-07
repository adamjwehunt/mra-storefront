import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProductGrid } from "@/components/product-grid";
import { fixtureCatalog } from "./fixture";
import { formatMoney, formatPriceRange, getProductImage, PRODUCT_IMAGE_FALLBACK } from "./format";
import { getCatalogAdapter } from "./index";
import { createShopifyStorefrontCatalog, mapShopifyProduct, normalizeProductHandle, type ShopifyProduct } from "./shopify";

const storefrontProduct: ShopifyProduct = {
  id: "gid://shopify/Product/123",
  handle: "catphomet-art-print",
  title: "Catphomet Art Print",
  description: "A small spooky cat print.",
  descriptionHtml: '<p>A small spooky cat print. <a href="/products/other-print">Related print</a></p>',
  availableForSale: true,
  productType: "Art Print",
  vendor: "Marisa Rivera Art",
  tags: ["cats", "spooky"],
  seo: { title: "Catphomet | Marisa Rivera Art", description: "A spooky cat print." },
  featuredImage: { url: "https://cdn.shopify.com/catphomet.jpg", altText: null, width: 1200, height: 1500 },
  images: { nodes: [{ url: "https://cdn.shopify.com/catphomet.jpg", altText: "Catphomet art print", width: 1200, height: 1500 }] },
  priceRange: { minVariantPrice: { amount: "16.00", currencyCode: "USD" }, maxVariantPrice: { amount: "20.00", currencyCode: "USD" } },
  variants: { nodes: [{ id: "gid://shopify/ProductVariant/123", title: "8 x 10 in", availableForSale: true, price: { amount: "20.00", currencyCode: "USD" }, selectedOptions: [{ name: "Format", value: "8 x 10 in" }], image: null }] },
};

function jsonResponse(data: unknown) {
  return new Response(JSON.stringify(data), { status: 200, headers: { "Content-Type": "application/json" } });
}

describe("catalog adapters", () => {
  it("maps the Storefront API response into the stable website product shape", () => {
    const product = mapShopifyProduct(storefrontProduct);
    expect(product).toMatchObject({ handle: "catphomet-art-print", productType: "Art Print", vendor: "Marisa Rivera Art", tags: ["cats", "spooky"] });
    expect(product.featuredImage?.alt).toBe("Catphomet Art Print");
    expect(product.descriptionHtml).toContain("<p>");
    expect(product.descriptionHtml).toContain('href="/products/other-print"');
    expect(product.variants[0]).toMatchObject({ title: "8 x 10 in", availableForSale: true });
  });

  it("tolerates missing optional arrays and removes duplicated image URLs", () => {
    const sparse = mapShopifyProduct({ ...storefrontProduct, tags: undefined, seo: undefined, variants: undefined, images: { nodes: [storefrontProduct.featuredImage!, storefrontProduct.featuredImage!] } });
    expect(sparse.tags).toEqual([]); expect(sparse.seo).toEqual({ title: null, description: null }); expect(sparse.variants).toEqual([]); expect(sparse.images).toHaveLength(1);
  });

  it("normalizes malformed image dimensions without discarding a usable image", () => {
    const product = mapShopifyProduct({
      ...storefrontProduct,
      featuredImage: { ...storefrontProduct.featuredImage!, width: -1, height: Number.NaN },
    });
    expect(product.featuredImage).toMatchObject({ width: null, height: null });
  });

  it("normalizes safe product handles and rejects unsafe route input without a request", async () => {
    expect(normalizeProductHandle(" Catphomet-Art-Print ")).toBe("catphomet-art-print");
    expect(normalizeProductHandle("../private")).toBeNull();
    let calls = 0;
    const adapter = createShopifyStorefrontCatalog({ storeDomain: "shop.test", privateAccessToken: "secret" }, async () => { calls += 1; return jsonResponse({ data: { product: storefrontProduct } }); });
    await expect(adapter.getProduct("../private")).resolves.toMatchObject({ status: "ready", product: null });
    expect(calls).toBe(0);
  });

  it("uses fixtures when Storefront API configuration is absent", async () => {
    const adapter = getCatalogAdapter({});
    expect(adapter.source).toBe("fixture");
    await expect(adapter.getProduct("ghost-garden-art-print")).resolves.toMatchObject({ status: "ready", product: { handle: "ghost-garden-art-print" } });
  });

  it("reports a deliberate Shopify selection without configuration as unavailable", async () => {
    const adapter = getCatalogAdapter({ CATALOG_SOURCE: "shopify" });
    await expect(adapter.getProducts()).resolves.toMatchObject({ source: "shopify", status: "unavailable", products: [] });
  });

  it("distinguishes a live empty catalog from an API failure", async () => {
    const adapter = createShopifyStorefrontCatalog(
      { storeDomain: "your-store.myshopify.com", privateAccessToken: "private-token" },
      async () => jsonResponse({ data: { products: { nodes: [] } } }),
    );
    await expect(adapter.getProducts()).resolves.toMatchObject({ source: "shopify", status: "empty", products: [] });
  });

  it("fails the catalog closed when price data is malformed", async () => {
    const adapter = createShopifyStorefrontCatalog(
      { storeDomain: "shop.test", privateAccessToken: "secret" },
      async () => jsonResponse({
        data: {
          products: {
            nodes: [{
              ...storefrontProduct,
              priceRange: {
                ...storefrontProduct.priceRange,
                minVariantPrice: { amount: "not-a-price", currencyCode: "USD" },
              },
            }],
          },
        },
      }),
    );
    await expect(adapter.getProducts()).resolves.toMatchObject({ status: "unavailable", products: [] });
  });

  it("fails the catalog closed when duplicate product handles make routes ambiguous", async () => {
    const adapter = createShopifyStorefrontCatalog(
      { storeDomain: "shop.test", privateAccessToken: "secret" },
      async () => jsonResponse({ data: { products: { nodes: [storefrontProduct, { ...storefrontProduct, id: "duplicate" }] } } }),
    );
    await expect(adapter.getProducts()).resolves.toMatchObject({ status: "unavailable", products: [] });
  });

  it("looks up a live product by handle and does not return token material", async () => {
    let requestHeaders: Headers | undefined;
    let requestSignal: AbortSignal | null | undefined;
    const secret = "private-token-never-rendered";
    const adapter = createShopifyStorefrontCatalog(
      { storeDomain: "your-store.myshopify.com", privateAccessToken: secret },
      async (_input, init) => {
        requestHeaders = new Headers(init?.headers);
        requestSignal = init?.signal;
        return jsonResponse({ data: { product: storefrontProduct } });
      },
    );
    const result = await adapter.getProduct("catphomet-art-print");
    expect(result.product?.handle).toBe("catphomet-art-print");
    expect(requestHeaders?.get("Shopify-Storefront-Private-Token")).toBe(secret);
    expect(requestSignal).toBeInstanceOf(AbortSignal);
    expect(JSON.stringify(result)).not.toContain(secret);
    expect(renderToStaticMarkup(createElement(ProductGrid, { products: [result.product!] }))).not.toContain(secret);
  });

  it("bounds Storefront reads with an abort signal", async () => {
    let signal: AbortSignal | null | undefined;
    const adapter = createShopifyStorefrontCatalog(
      { storeDomain: "shop.test", privateAccessToken: "secret" },
      async (_input, init) => {
        signal = init?.signal;
        return jsonResponse({ data: { products: { nodes: [] } } });
      },
    );
    await adapter.getProducts();
    expect(signal).toBeInstanceOf(AbortSignal);
  });

  it("renders product cards as product-detail links", () => {
    const html = renderToStaticMarkup(createElement(ProductGrid, { products: [mapShopifyProduct(storefrontProduct)] }));
    expect(html).toContain('href="/products/catphomet-art-print"');
    expect(html).toContain('loading="lazy"');
  });

  it("returns null for a missing product rather than failing the catalog", async () => {
    const adapter = createShopifyStorefrontCatalog(
      { storeDomain: "your-store.myshopify.com", privateAccessToken: "private-token" },
      async () => jsonResponse({ data: { product: null } }),
    );
    await expect(adapter.getProduct("missing-product")).resolves.toMatchObject({ status: "ready", product: null });
  });

  it("does not retry authentication failures or expose token material", async () => {
    const secret = "secret-never-return"; let calls = 0;
    const adapter = createShopifyStorefrontCatalog({ storeDomain: "shop.test", privateAccessToken: secret }, async () => { calls += 1; return new Response(JSON.stringify({ errors: [{ message: secret }] }), { status: 401 }); });
    const result = await adapter.getProducts();
    expect(calls).toBe(1); expect(result.status).toBe("unavailable"); expect(JSON.stringify(result)).not.toContain(secret);
  });
});

describe("catalog presentation helpers", () => {
  it("formats single prices and ranges", () => {
    expect(formatMoney({ amount: "20.00", currencyCode: "USD" })).toBe("$20");
    expect(formatPriceRange({ min: { amount: "16.00", currencyCode: "USD" }, max: { amount: "20.00", currencyCode: "USD" } })).toBe("$16 - $20");
  });

  it("uses the local fallback image when Shopify returns no image", () => {
    expect(getProductImage(null)).toMatchObject({ url: PRODUCT_IMAGE_FALLBACK, alt: "Product image unavailable." });
  });

  it("keeps fixture products available for local route development", async () => {
    await expect(fixtureCatalog.getProducts()).resolves.toMatchObject({ source: "fixture", status: "ready" });
  });
});

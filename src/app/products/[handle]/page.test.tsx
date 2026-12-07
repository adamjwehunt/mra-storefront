import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getProductForRoute: vi.fn(),
  getProductsForRoute: vi.fn(),
  notFound: vi.fn(() => { throw new Error("not found"); }),
  cacheCalls: [] as Array<{ keys: string[]; options: { revalidate?: number } }>,
}));

// Records how the page asks Next to cache its outage marker; runs the read directly.
vi.mock("next/cache", () => ({
  unstable_cache: (fn: () => unknown, keys: string[], options: { revalidate?: number }) => { mocks.cacheCalls.push({ keys, options }); return fn; },
}));

vi.mock("@/lib/catalog/product-loader", () => ({ getProductForRoute: mocks.getProductForRoute }));
vi.mock("@/lib/catalog/products-loader", () => ({ getProductsForRoute: mocks.getProductsForRoute }));
vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));

import ProductPage, { ProductBreadcrumb, buildBreadcrumbJsonLd, buildProductJsonLd, generateMetadata, productForClient } from "./page";

const product = {
  id: "product", handle: "product", title: "Server product title", description: "Server description", descriptionHtml: "<p>Server description</p>",
  availableForSale: true, productType: "", vendor: "Marisa Rivera Art", tags: [], seo: { title: null, description: null }, featuredImage: null, images: [],
  priceRange: { min: { amount: "20.00", currencyCode: "USD" }, max: { amount: "20.00", currencyCode: "USD" } }, variants: [],
};

describe("ProductPage", () => {
  beforeEach(() => {
    mocks.getProductForRoute.mockReset();
    mocks.getProductsForRoute.mockReset();
    mocks.getProductsForRoute.mockResolvedValue({ source: "shopify", status: "ready", products: [] });
    mocks.notFound.mockClear();
  });

  it("renders primary product content on the server", async () => {
    mocks.getProductForRoute.mockResolvedValue({ source: "shopify", status: "ready", product });
    const page = await ProductPage({ params: Promise.resolve({ handle: "product" }) });
    expect(renderToStaticMarkup(page)).toContain("Server product title");
  });

  it("renders the friendly unavailable state during a catalog outage without dynamic APIs", async () => {
    mocks.getProductForRoute.mockResolvedValue({ source: "shopify", status: "unavailable", product: null, message: "down" });
    const markup = renderToStaticMarkup(await ProductPage({ params: Promise.resolve({ handle: "product" }) }));
    expect(markup).toContain("Shop temporarily unavailable.");
    // The outage render is capped to a one-second ISR window rather than the 300s product TTL.
    expect(mocks.cacheCalls).toEqual([{ keys: ["product-page-outage-marker"], options: { revalidate: 1 } }]);
  });

  it("sends the client detail component descriptions without Etsy links", () => {
    const dirty = { ...product, description: "Pumpkin. See https://www.etsy.com/listing/1/x", descriptionHtml: '<p>Pumpkin.</p><p>See <a href="https://www.etsy.com/listing/1/x">https://www.etsy.com/listing/1/x</a></p>' };
    expect(JSON.stringify(productForClient(dirty))).not.toContain("etsy.com");
  });

  it("uses notFound for a missing product", async () => {
    mocks.getProductForRoute.mockResolvedValue({ source: "shopify", status: "ready", product: null });
    await expect(ProductPage({ params: Promise.resolve({ handle: "missing" }) })).rejects.toThrow("not found");
    expect(mocks.notFound).toHaveBeenCalledOnce();
  });

  it("caps metadata descriptions and selects the effective lead image for Open Graph", async () => {
    const lead = { url: "/images/portfolio/approved/product-1200w.webp", alt: "Approved lead", width: 1200, height: 1500 };
    mocks.getProductForRoute.mockResolvedValue({ source: "shopify", status: "ready", product: { ...product, seo: { title: null, description: "x".repeat(220) }, featuredImage: lead, images: [lead] } });
    const metadata = await generateMetadata({ params: Promise.resolve({ handle: "product" }) });
    expect(metadata.description!.length).toBeLessThanOrEqual(155);
    expect(metadata.openGraph).toMatchObject({ images: [{ url: lead.url, width: 1200, height: 1500, alt: "Approved lead" }] });
  });

  it("not-founds missing products, noindexes unavailable ones, and omits empty optional JSON-LD fields", async () => {
    mocks.getProductForRoute.mockResolvedValue({ source: "shopify", status: "ready", product: null });
    await expect(generateMetadata({ params: Promise.resolve({ handle: "missing" }) })).rejects.toThrow("not found");
    mocks.getProductForRoute.mockResolvedValue({ source: "shopify", status: "unavailable", product: null, message: "down" });
    await expect(generateMetadata({ params: Promise.resolve({ handle: "missing" }) })).resolves.toMatchObject({ robots: { index: false, follow: false } });
    const structured = buildProductJsonLd({ ...product, description: "", descriptionHtml: "", vendor: "", images: [], variants: [] });
    expect(structured).not.toHaveProperty("description");
    expect(structured).not.toHaveProperty("image");
    expect(structured.brand).toEqual({ "@type": "Organization", name: "Marisa Rivera Art" });
    expect(structured).not.toHaveProperty("offers");
  });

  it("emits a Home -> Shop -> product breadcrumb trail for rich results", () => {
    const crumbs = buildBreadcrumbJsonLd(product);
    expect(crumbs["@type"]).toBe("BreadcrumbList");
    expect(crumbs.itemListElement.map((c) => c.name)).toEqual(["Home", "Shop", "Server product title"]);
    expect(crumbs.itemListElement.map((c) => c.position)).toEqual([1, 2, 3]);
    expect(crumbs.itemListElement[2].item).toContain("/products/product");
  });

  it("keeps sizes out of metadata, JSON-LD, and breadcrumbs", async () => {
    const sized = { ...product, title: "Ghost Art Print: Light and Shadow Doorway (8x10)", seo: { title: "Ghost Art Print: Light and Shadow Doorway (8x10) | Marisa Rivera Art", description: null } };
    mocks.getProductForRoute.mockResolvedValue({ source: "shopify", status: "ready", product: sized });
    const metadata = await generateMetadata({ params: Promise.resolve({ handle: "product" }) });
    expect(metadata.title).toBe("Ghost Art Print: Light and Shadow Doorway");
    expect(metadata.openGraph).toMatchObject({ title: "Ghost Art Print: Light and Shadow Doorway | Marisa Rivera Art", url: "/products/product" });
    expect(buildProductJsonLd(sized).name).toBe("Ghost Art Print: Light and Shadow Doorway");
    expect(buildBreadcrumbJsonLd(sized).itemListElement[3].name).toBe("Ghost Art Print: Light and Shadow Doorway");
  });

  const variants = [
    { id: "a", title: "5x7 / Border", availableForSale: true, price: { amount: "16.0", currencyCode: "USD" }, selectedOptions: [{ name: "Size", value: "5x7" }], image: null },
    { id: "b", title: "8x10 / Border", availableForSale: true, price: { amount: "25", currencyCode: "USD" }, selectedOptions: [{ name: "Size", value: "8x10" }], image: null },
    { id: "c", title: "8x10 / No Border", availableForSale: true, price: { amount: "25", currencyCode: "USD" }, selectedOptions: [{ name: "Size", value: "8x10" }], image: null },
  ];

  it("emits one AggregateOffer instead of an offer per variant", () => {
    const offers = buildProductJsonLd({ ...product, variants }, false).offers;
    expect(offers).toMatchObject({ "@type": "AggregateOffer", priceCurrency: "USD", lowPrice: "16.00", highPrice: "25.00", offerCount: 3 });
    expect(offers?.url).toMatch(/\/products\/product$/);
  });

  it("claims availability only while checkout is enabled", () => {
    expect(buildProductJsonLd({ ...product, variants }, false).offers).not.toHaveProperty("availability");
    expect(buildProductJsonLd({ ...product, variants }, true).offers).toMatchObject({ availability: "https://schema.org/InStock" });
    expect(buildProductJsonLd({ ...product, availableForSale: false, variants }, true).offers).toMatchObject({ availability: "https://schema.org/OutOfStock" });
  });

  it("cleans listing boilerplate out of the meta and JSON-LD descriptions", async () => {
    const listing = { ...product, title: "Moon Mirror Ghost Art Print", descriptionHtml: "<p>Maybe they are trying to mirror the moon.  Maybe we all do.</p><p>About this print:</p><p>- Matte finish<br>- Signed on the back</p><p>For more cute cat and spooky art, follow me on Instagram @marisariveraart</p>", variants: variants.slice(0, 2) };
    mocks.getProductForRoute.mockResolvedValue({ source: "shopify", status: "ready", product: listing });
    const metadata = await generateMetadata({ params: Promise.resolve({ handle: "product" }) });
    expect(metadata.description).toBe("Maybe they are trying to mirror the moon. Maybe we all do. Signed art print by Marisa Rivera, available in 5×7 and 8×10.");
    expect(buildProductJsonLd(listing, false).description).toBe("Maybe they are trying to mirror the moon. Maybe we all do.");
  });

  it("uses a resized Shopify image for social cards", async () => {
    const image = { url: "https://cdn.shopify.com/s/files/1/0765/files/a.jpg?v=1", alt: "Alt", width: 2250, height: 3000 };
    mocks.getProductForRoute.mockResolvedValue({ source: "shopify", status: "ready", product: { ...product, featuredImage: image, images: [image] } });
    const metadata = await generateMetadata({ params: Promise.resolve({ handle: "product" }) });
    expect(metadata.openGraph).toMatchObject({ images: [{ url: "https://cdn.shopify.com/s/files/1/0765/files/a.jpg?v=1&width=1200", width: 1200, height: 1600 }] });
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image", images: ["https://cdn.shopify.com/s/files/1/0765/files/a.jpg?v=1&width=1200"] });
  });

  const print = { ...product, id: "p", handle: "moon-cat-art-print", title: "Moon Cat Art Print (8x10)", tags: ["cat", "moon"], variants };
  const sticker = { ...product, id: "s", handle: "moth-sticker", title: "Little Moth Sticker", tags: ["moth"], variants };

  it("declares US shipping with handling and transit times on the offer", () => {
    const offers = buildProductJsonLd(print, true).offers;
    expect(offers?.shippingDetails).toEqual({
      "@type": "OfferShippingDetails",
      shippingRate: { "@type": "MonetaryAmount", value: "8.00", currency: "USD" },
      shippingDestination: { "@type": "DefinedRegion", addressCountry: "US" },
      deliveryTime: {
        "@type": "ShippingDeliveryTime",
        handlingTime: { "@type": "QuantitativeValue", minValue: 3, maxValue: 5, unitCode: "DAY" },
        transitTime: { "@type": "QuantitativeValue", minValue: 2, maxValue: 5, unitCode: "DAY" },
      },
    });
  });

  it("marks art prints as not returnable", () => {
    expect(buildProductJsonLd(print, true).offers?.hasMerchantReturnPolicy).toEqual({
      "@type": "MerchantReturnPolicy",
      applicableCountry: "US",
      merchantReturnLink: "https://marisariveraart.com/policies/returns",
      returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
    });
  });

  it("gives stickers, pins and cards a 14-day return-by-mail window with customer-paid shipping", () => {
    for (const title of ["Little Moth Sticker", "Skull Enamel Pin", "Goose Greeting Card"]) {
      expect(buildProductJsonLd({ ...sticker, title, handle: title.toLowerCase().replace(/ /g, "-") }, true).offers?.hasMerchantReturnPolicy).toMatchObject({
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: 14,
        returnMethod: "https://schema.org/ReturnByMail",
        returnFees: "https://schema.org/ReturnShippingFees",
        applicableCountry: "US",
        merchantReturnLink: "https://marisariveraart.com/policies/returns",
      });
    }
  });

  it("omits the return policy for products the store has no policy for", () => {
    for (const title of ["Moon Sun Catcher", "Plush Doll", "Tattoo Flash Ticket"]) {
      const offers = buildProductJsonLd({ ...product, title, handle: title.toLowerCase().replace(/ /g, "-"), variants }, true).offers;
      expect(offers).toHaveProperty("shippingDetails");
      expect(offers).not.toHaveProperty("hasMerchantReturnPolicy");
    }
  });

  it("serializes the offers block as valid JSON", () => {
    expect(() => JSON.parse(JSON.stringify(buildProductJsonLd(print, true)))).not.toThrow();
  });

  it("adds the category to the breadcrumb trail JSON-LD", () => {
    const crumbs = buildBreadcrumbJsonLd(print);
    expect(crumbs.itemListElement.map((c) => c.name)).toEqual(["Home", "Shop", "Prints", "Moon Cat Art Print"]);
    expect(crumbs.itemListElement.map((c) => c.position)).toEqual([1, 2, 3, 4]);
    expect(crumbs.itemListElement[2].item).toBe("https://marisariveraart.com/prints");
  });

  it("renders an accessible breadcrumb whose last item is the current page", () => {
    const markup = renderToStaticMarkup(<ProductBreadcrumb product={print} />);
    expect(markup).toContain('aria-label="Breadcrumb"');
    expect(markup).toContain("<ol>");
    expect(markup).toContain('<a href="/shop">Shop</a>');
    expect(markup).toContain('<a href="/prints">Prints</a>');
    expect(markup).toContain('<li aria-current="page">Moon Cat Art Print</li>');
  });

  it("shows one back path: the breadcrumb replaces the Back to shop link", async () => {
    mocks.getProductForRoute.mockResolvedValue({ source: "shopify", status: "ready", product: print });
    const markup = renderToStaticMarkup(await ProductPage({ params: Promise.resolve({ handle: print.handle }) }));
    expect(markup).toContain('aria-label="Breadcrumb"');
    expect(markup).not.toContain("Back to shop");
  });

  it("renders a quiet More from the shop row of related in-stock products without descriptions", async () => {
    const other = { ...print, id: "o", handle: "ghost-art-print", title: "Ghost Art Print", description: "secret marketplace text", descriptionHtml: "<p>secret marketplace text</p>" };
    mocks.getProductForRoute.mockResolvedValue({ source: "shopify", status: "ready", product: print });
    mocks.getProductsForRoute.mockResolvedValue({ source: "shopify", status: "ready", products: [print, other, sticker] });
    const markup = renderToStaticMarkup(await ProductPage({ params: Promise.resolve({ handle: print.handle }) }));
    expect(markup).toContain("<h2");
    expect(markup).toContain("More from the shop");
    expect(markup).toContain('href="/products/ghost-art-print"');
    expect(markup).not.toContain('href="/products/moth-sticker"');
    expect(markup).not.toContain("secret marketplace text");
  });

  it("omits the related row when nothing is related", async () => {
    mocks.getProductForRoute.mockResolvedValue({ source: "shopify", status: "ready", product: print });
    mocks.getProductsForRoute.mockResolvedValue({ source: "shopify", status: "ready", products: [print] });
    expect(renderToStaticMarkup(await ProductPage({ params: Promise.resolve({ handle: print.handle }) }))).not.toContain("More from the shop");
  });

  it("still renders the product when the catalog list is unavailable", async () => {
    mocks.getProductForRoute.mockResolvedValue({ source: "shopify", status: "ready", product: print });
    mocks.getProductsForRoute.mockResolvedValue({ source: "shopify", status: "unavailable", products: [], message: "down" });
    const markup = renderToStaticMarkup(await ProductPage({ params: Promise.resolve({ handle: print.handle }) }));
    expect(markup).toContain("Moon Cat Art Print");
    expect(markup).not.toContain("More from the shop");
  });
});

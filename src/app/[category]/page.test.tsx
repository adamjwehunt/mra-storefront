import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getProducts: vi.fn() }));

vi.mock("@/lib/catalog/products-loader", () => ({ getProductsForRoute: mocks.getProducts }));

import MerchandiseCategoryPage, { generateMetadata, generateStaticParams } from "./page";

const product = {
  id: "print", handle: "moon-cat-art-print", title: "Moon Cat Art Print", description: "", descriptionHtml: "", availableForSale: true, productType: "", vendor: "", tags: [], seo: { title: null, description: null }, featuredImage: null, images: [], priceRange: { min: { amount: "20.00", currencyCode: "USD" }, max: { amount: "20.00", currencyCode: "USD" } }, variants: [],
};

describe("merchandise category page", () => {
  beforeEach(() => mocks.getProducts.mockReset());

  it("renders the supported top-level category paths", () => {
    expect(generateStaticParams()).toEqual([{ category: "prints" }, { category: "stickers" }, { category: "pins" }, { category: "cards" }]);
  });

  it("renders a filtered product index and a simple empty state", async () => {
    mocks.getProducts.mockResolvedValue({ status: "ready", products: [product] });
    const prints = renderToStaticMarkup(await MerchandiseCategoryPage({ params: Promise.resolve({ category: "prints" }), searchParams: Promise.resolve({}) }));
    expect(prints).toContain("<h1");
    expect(prints).toContain("Moon Cat Art Print");
    expect(renderToStaticMarkup(await MerchandiseCategoryPage({ params: Promise.resolve({ category: "stickers" }), searchParams: Promise.resolve({}) }))).toContain("No stickers yet.");
  });

  it("server-renders the requested page with prev/next links and a self-canonical", async () => {
    const products = Array.from({ length: 60 }, (_, index) => ({ ...product, id: `p${index}`, handle: `cat-art-print-${index}`, title: `Cat Art Print ${String(index).padStart(2, "0")}` }));
    mocks.getProducts.mockResolvedValue({ status: "ready", products });
    const markup = renderToStaticMarkup(await MerchandiseCategoryPage({ params: Promise.resolve({ category: "prints" }), searchParams: Promise.resolve({ page: "2" }) }));
    expect(markup).toContain("Cat Art Print 24");
    expect(markup).not.toContain("Cat Art Print 00");
    expect(markup).toContain('rel="prev"');
    expect(markup).toContain('href="/prints"');
    expect(markup).toContain('rel="next"');
    expect(markup).toContain('href="/prints?page=3"');
    expect(markup).toContain("CollectionPage");
    const metadata = await generateMetadata({ params: Promise.resolve({ category: "prints" }), searchParams: Promise.resolve({ page: "2" }) });
    expect(metadata.alternates).toEqual({ canonical: "/prints?page=2" });
    expect(metadata.openGraph).toMatchObject({ url: "/prints?page=2" });
  });

  it("gives the first page its own Open Graph and Twitter fields", async () => {
    const metadata = await generateMetadata({ params: Promise.resolve({ category: "prints" }), searchParams: Promise.resolve({}) });
    expect(metadata.alternates).toEqual({ canonical: "/prints" });
    expect(metadata.openGraph).toMatchObject({ title: "Prints by Marisa Rivera | Marisa Rivera Art", url: "/prints" });
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image", title: "Prints by Marisa Rivera | Marisa Rivera Art" });
  });
});

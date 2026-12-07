import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { formatPriceLabel, ProductGrid } from "./product-grid";
import type { CatalogProduct } from "@/lib/catalog";

const product: CatalogProduct = {
  id: "moon", handle: "moon-cat-art-print", title: "Moon Cat Art Print", description: "", descriptionHtml: "", availableForSale: true, productType: "Art Print", vendor: "Marisa Rivera Art", tags: [], seo: { title: null, description: null },
  featuredImage: { url: "/images/placeholders/product-frame.svg", alt: "Moon Cat print" }, images: [], priceRange: { min: { amount: "20.00", currencyCode: "USD" }, max: { amount: "20.00", currencyCode: "USD" } }, variants: [],
};

describe("ProductGrid", () => {
  it("gives each product card a concise artwork-action name", () => {
    const markup = renderToStaticMarkup(<ProductGrid products={[product]} />);
    expect(markup).toContain('aria-label="View Moon Cat Art Print"');
    expect(markup).toContain('href="/products/moon-cat-art-print"');
    expect(markup).not.toContain('aria-label="View Moon Cat $20"');
  });

  it("labels a price range as From the lowest price, and leaves equal prices alone", () => {
    const money = (amount: string) => ({ amount, currencyCode: "USD" });
    expect(formatPriceLabel({ min: money("16.00"), max: money("25.00") })).toBe("From $16");
    expect(formatPriceLabel({ min: money("20.00"), max: money("20.00") })).toBe("$20");
    expect(renderToStaticMarkup(<ProductGrid products={[{ ...product, priceRange: { min: money("16.00"), max: money("25.00") } }]} />)).toContain("From $16");
  });

  it("labels sold-out products with text and keeps the price visible", () => {
    const markup = renderToStaticMarkup(<ProductGrid products={[{ ...product, availableForSale: false }, { ...product, id: "b", handle: "b", availableForSale: true }]} />);
    expect(markup.match(/Sold out/g)).toHaveLength(1);
    expect(markup).toContain("product-tile__price--muted");
    expect(markup).toContain("$20");
  });
});

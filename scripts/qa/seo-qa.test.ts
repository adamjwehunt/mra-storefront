import { describe, expect, it } from "vitest";
import { extractSeo } from "./seo-qa.mjs";

describe("SEO extraction", () => {
  const html = `
    <title>Shop - Marisa Rivera Art</title>
    <link rel="canonical" href="https://marisariveraart.com/shop"/>
    <meta name="description" content="Art prints and goods."/>
    <meta name="robots" content="noindex, follow"/>
    <meta property="og:title" content="Shop"/>
    <meta property="og:image" content="https://cdn.shopify.com/x.jpg"/>
    <script type="application/ld+json">{"@type":"Product","name":"Cat","offers":{"price":"20.0","priceCurrency":"USD"}}</script>
  `;

  it("pulls title, canonical, description and robots", () => {
    const seo = extractSeo(html);
    expect(seo.title).toBe("Shop - Marisa Rivera Art");
    expect(seo.canonical).toBe("https://marisariveraart.com/shop");
    expect(seo.description).toBe("Art prints and goods.");
    expect(seo.metaRobots).toBe("noindex, follow");
    expect(seo.ogImage).toBe("https://cdn.shopify.com/x.jpg");
  });

  it("reads the runtime X-Robots-Tag header, not just the meta tag", () => {
    const headers = new Map([["x-robots-tag", "noindex, nofollow"]]);
    expect(extractSeo("<title>x</title>", headers).headerRobots).toBe("noindex, nofollow");
  });

  it("parses JSON-LD and flags malformed blocks", () => {
    const seo = extractSeo(html);
    expect(seo.jsonLd[0]["@type"]).toBe("Product");
    expect(seo.jsonLd.some((e: { __malformed?: boolean }) => e.__malformed)).toBe(false);

    const bad = extractSeo(`<script type="application/ld+json">{not json}</script>`);
    expect(bad.jsonLd[0].__malformed).toBe(true);
  });

  it("returns nulls rather than throwing on an empty document", () => {
    const seo = extractSeo("");
    expect(seo.title).toBeNull();
    expect(seo.jsonLd).toEqual([]);
  });
});

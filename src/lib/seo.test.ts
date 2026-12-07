import { describe, expect, it } from "vitest";
import { buildCollectionJsonLd, buildSiteJsonLd, formatOfferPrice, pageMetadata, productPageTitle, socialImageFor } from "./seo";
import { pageHref, paginationLinks, pagedTitle } from "./seo-pagination";
import { SITE_OG_IMAGE } from "./site";

describe("pageMetadata", () => {
  it("gives a route its own title, canonical, Open Graph and Twitter fields", () => {
    const metadata = pageMetadata({ title: "About Marisa Rivera", description: "About the artist.", path: "/about" });
    expect(metadata.alternates).toEqual({ canonical: "/about" });
    expect(metadata.openGraph).toMatchObject({ type: "website", title: "About Marisa Rivera | Marisa Rivera Art", url: "/about", description: "About the artist.", images: [SITE_OG_IMAGE] });
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image", title: "About Marisa Rivera | Marisa Rivera Art", description: "About the artist.", images: [SITE_OG_IMAGE.url] });
  });
});

describe("productPageTitle", () => {
  it("leaves titles that fit the 60 character budget alone", () => {
    expect(productPageTitle("Witch in the Window Art Print")).toBe("Witch in the Window Art Print");
  });

  it("drops an Etsy-style tail after a pipe when the title would be over 60 with the brand", () => {
    expect(productPageTitle("Cozy Skeleton Cat Art Print | Spooky Halloween Decor")).toBe("Cozy Skeleton Cat Art Print");
  });

  it("keeps a colon subtitle when the head alone would be generic", () => {
    expect(productPageTitle("Ghost Art Print: Light and Shadow Doorway")).toBe("Ghost Art Print: Light and Shadow Doorway");
  });

  it("drops a long colon tail when the head is specific enough", () => {
    expect(productPageTitle("Abstract Landscape Art Print: Ghostly Sky, Signed Matte Finish")).toBe("Abstract Landscape Art Print");
  });

  it("does not shorten when the head would be tiny, and strips a brand suffix", () => {
    expect(productPageTitle("Tattoo | Marisa Rivera Art Tattoo Design Ticket For Fans Of Spooky Art")).toBe("Tattoo | Marisa Rivera Art Tattoo Design Ticket For Fans Of Spooky Art");
    expect(productPageTitle("Moon Cat Art Print | Marisa Rivera Art")).toBe("Moon Cat Art Print");
  });
});

describe("socialImageFor", () => {
  it("asks Shopify's CDN for a 1200px image instead of the 2250px original", () => {
    const image = socialImageFor({ url: "https://cdn.shopify.com/s/files/1/0765/files/a.jpg?v=1", alt: "Alt", width: 2250, height: 3000 });
    expect(image).toEqual({ url: "https://cdn.shopify.com/s/files/1/0765/files/a.jpg?v=1&width=1200", width: 1200, height: 1600, alt: "Alt" });
  });

  it("passes local images through and handles no image", () => {
    expect(socialImageFor({ url: "/images/a.webp", alt: "A", width: 1200, height: 1500 })).toEqual({ url: "/images/a.webp", width: 1200, height: 1500, alt: "A" });
    expect(socialImageFor(null)).toBeUndefined();
  });
});

describe("site JSON-LD", () => {
  it("emits Organization, Person and WebSite in one graph", () => {
    const graph = buildSiteJsonLd()["@graph"];
    expect(graph.map((node) => node["@type"])).toEqual(["Organization", "Person", "WebSite"]);
    const [organization, person] = graph;
    expect(organization).toMatchObject({ name: "Marisa Rivera Art", sameAs: ["https://www.instagram.com/marisariveraart/"] });
    expect(String(organization.logo)).toMatch(/\/images\/brand\/marisa-rivera-art-banner\.png$/);
    expect(person).toMatchObject({ name: "Marisa Rivera", jobTitle: "Artist", worksFor: { "@id": organization["@id"] } });
  });

  it("emits a CollectionPage with an ItemList of the rendered products", () => {
    const collection = buildCollectionJsonLd({ name: "Shop", description: "d", path: "/shop?page=2", startPosition: 25, products: [{ handle: "a", title: "A" }, { handle: "b", title: "B" }] });
    expect(collection["@type"]).toBe("CollectionPage");
    expect(collection.mainEntity.numberOfItems).toBe(2);
    expect(collection.mainEntity.itemListElement.map((item) => item.position)).toEqual([25, 26]);
    expect(collection.mainEntity.itemListElement[0].url).toMatch(/\/products\/a$/);
  });

  it("formats prices with two decimals", () => {
    expect(formatOfferPrice("16.0")).toBe("16.00");
    expect(formatOfferPrice(25)).toBe("25.00");
  });
});

describe("pagination helpers", () => {
  it("builds self-canonical page URLs that keep other filters", () => {
    expect(pageHref("/shop", 1)).toBe("/shop");
    expect(pageHref("/shop", 3)).toBe("/shop?page=3");
    expect(pageHref("/shop", 2, { tag: "ghost" })).toBe("/shop?tag=ghost&page=2");
    expect(paginationLinks({ basePath: "/prints", page: 2, totalPages: 3 })).toEqual({ prev: "/prints", next: "/prints?page=3", canonical: "/prints?page=2" });
    expect(paginationLinks({ basePath: "/prints", page: 1, totalPages: 1 })).toMatchObject({ prev: null, next: null });
    expect(pagedTitle("Shop", 2)).toBe("Shop (page 2)");
  });
});

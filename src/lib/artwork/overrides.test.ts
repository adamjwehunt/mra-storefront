import { describe, expect, it } from "vitest";
import type { CatalogProduct } from "@/lib/catalog/types";
import type { RawArtworkRecord } from "./types";
import { applyArtworkOverride, artworkOverridesByProductHandle, uniqueCatalogImages } from "./overrides";

const product: CatalogProduct = {
  id: "product-1", handle: "ghost-garden-print", title: "Ghost Garden Print",
  description: "", descriptionHtml: "", availableForSale: true, productType: "Print",
  vendor: "Marisa Rivera Art", tags: [], seo: { title: null, description: null },
  featuredImage: { url: "https://cdn.shopify.com/show-photo.jpg", alt: "Staged print" },
  images: [
    { url: "https://cdn.shopify.com/show-photo.jpg", alt: "Staged print" },
    { url: "https://cdn.shopify.com/detail-photo.jpg", alt: "Print detail" },
  ],
  priceRange: { min: { amount: "20", currencyCode: "USD" }, max: { amount: "20", currencyCode: "USD" } },
  variants: [],
};

function artwork(overrides: Partial<RawArtworkRecord> = {}): RawArtworkRecord {
  return {
    artworkId: "art_ghost_garden", title: "Ghost Garden", slug: "ghost-garden",
    sourceFilename: "ghost-garden-original.png", originalStorageLocation: "private://art_ghost_garden/original",
    publicImageUrl: "/images/portfolio/approved/ghost-garden.webp", publicImageWidth: 1600,
    publicImageHeight: 2000, derivatives: [{ purpose: "gallery", url: "/images/portfolio/approved/ghost-garden.webp", width: 1600, height: 2000, format: "webp" }], altText: "Ghosts among flowers.", description: "",
    tags: [], category: "Illustration", orientation: "portrait", medium: "Digital illustration", year: "2026", dimensions: "4:5",
    intendedProductTypes: ["print"], linkedShopifyProductHandles: ["ghost-garden-print"],
    linkedEtsyListingIds: [], approvalStatus: "approved", createdAt: "2026-07-12T00:00:00Z",
    updatedAt: "2026-07-12T00:00:00Z", provenanceNote: "Supplied directly by Marisa.",
    rightsUsageApproved: true, ...overrides,
  };
}

describe("raw artwork product overrides", () => {
  it("uses approved raw art as the lead image and retains Shopify product photography", () => {
    const result = applyArtworkOverride(product, [artwork()]);
    expect(result.featuredImage?.url).toBe("/images/portfolio/approved/ghost-garden.webp");
    expect(result.featuredImage?.alt).toBe("Ghosts among flowers.");
    expect(result.images.map((image) => image.url)).toEqual([
      "/images/portfolio/approved/ghost-garden.webp",
      "https://cdn.shopify.com/show-photo.jpg",
      "https://cdn.shopify.com/detail-photo.jpg",
    ]);
  });

  it("stacks multiple linked artworks in manifest order ahead of Shopify photography", () => {
    const second = artwork({ artworkId: "art_ghost_garden_alt", slug: "ghost-garden-alt", publicImageUrl: "/images/portfolio/approved/ghost-garden-alt.webp", derivatives: [{ purpose: "gallery", url: "/images/portfolio/approved/ghost-garden-alt.webp", width: 1600, height: 2000, format: "webp" }], altText: "Alternate crop." });
    const result = applyArtworkOverride(product, [artwork(), second]);
    expect(result.featuredImage?.url).toBe("/images/portfolio/approved/ghost-garden.webp");
    expect(result.images.map((image) => image.url)).toEqual([
      "/images/portfolio/approved/ghost-garden.webp",
      "/images/portfolio/approved/ghost-garden-alt.webp",
      "https://cdn.shopify.com/show-photo.jpg",
      "https://cdn.shopify.com/detail-photo.jpg",
    ]);
  });

  it("falls back unchanged when no approved mapping exists", () => {
    expect(applyArtworkOverride(product, [])).toBe(product);
    expect(applyArtworkOverride(product, [artwork({ approvalStatus: "metadata-review" })])).toBe(product);
  });

  it("rejects private, remote, and rights-unapproved records from the public override map", () => {
    expect(artworkOverridesByProductHandle([artwork({ publicImageUrl: "https://example.com/original.png" })]).size).toBe(0);
    expect(artworkOverridesByProductHandle([artwork({ rightsUsageApproved: false })]).size).toBe(0);
  });

  it("falls back to Shopify when the approved local lead derivative is missing", () => {
    expect(applyArtworkOverride(product, [artwork({ derivatives: [] })])).toBe(product);
  });

  it("deduplicates the raw-art lead and repeated Shopify URLs while preserving first-image order", () => {
    const repeated = { ...product, images: [
      { url: "/images/portfolio/approved/ghost-garden.webp?v=old", alt: "Old duplicate" },
      ...product.images,
      { url: "https://cdn.shopify.com/show-photo.jpg?width=800", alt: "Resized duplicate" },
    ] };
    const result = applyArtworkOverride(repeated, [artwork()]);
    expect(result.images.map((image) => image.url)).toEqual([
      "/images/portfolio/approved/ghost-garden.webp",
      "https://cdn.shopify.com/show-photo.jpg",
      "https://cdn.shopify.com/detail-photo.jpg",
    ]);
  });

  it("deduplicates arbitrary catalog galleries by canonical URL", () => {
    expect(uniqueCatalogImages([{ url: "https://cdn.shopify.com/a.jpg", alt: "A" }, { url: "https://cdn.shopify.com/a.jpg?v=2", alt: "A resized" }])).toHaveLength(1);
  });
});

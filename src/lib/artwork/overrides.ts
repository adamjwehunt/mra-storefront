import type { CatalogImage, CatalogProduct } from "@/lib/catalog/types";
import type { RawArtworkRecord } from "./types";

export const LOCAL_APPROVED_ART_PREFIX = "/images/portfolio/approved/";

export function isPublishableArtwork(record: RawArtworkRecord) {
  const declaredLead = record.derivatives.find((derivative) => derivative.url === record.publicImageUrl);
  return record.approvalStatus === "approved"
    && record.rightsUsageApproved
    && record.publicImageUrl.startsWith(LOCAL_APPROVED_ART_PREFIX)
    && record.publicImageWidth > 0
    && record.publicImageHeight > 0
    && record.altText.trim().length > 0
    && declaredLead?.width === record.publicImageWidth
    && declaredLead.height === record.publicImageHeight;
}

export function artworkOverridesByProductHandle(records: RawArtworkRecord[]) {
  const overrides = new Map<string, RawArtworkRecord[]>();
  for (const record of records) {
    if (!isPublishableArtwork(record)) continue;
    for (const handle of record.linkedShopifyProductHandles) {
      if (!handle.trim()) continue;
      overrides.set(handle, [...(overrides.get(handle) ?? []), record]);
    }
  }
  return overrides;
}

function imageIdentity(url: string) {
  try { const parsed = new URL(url, "https://local.invalid"); return `${parsed.origin}${parsed.pathname}`; }
  catch { return url.split(/[?#]/, 1)[0]; }
}

export function uniqueCatalogImages(images: CatalogImage[]) {
  const seen = new Set<string>();
  return images.filter((image) => {
    const identity = imageIdentity(image.url);
    if (seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
}

export function applyArtworkOverride(product: CatalogProduct, records: RawArtworkRecord[]): CatalogProduct {
  const artworks = artworkOverridesByProductHandle(records).get(product.handle);
  if (!artworks?.length) return product;

  // Manifest order decides the gallery order; the first linked artwork is the
  // shop-index thumbnail, and Shopify photography follows the artwork leads.
  const leadImages: CatalogImage[] = artworks.map((artwork) => ({
    url: artwork.publicImageUrl,
    alt: artwork.altText,
    width: artwork.publicImageWidth,
    height: artwork.publicImageHeight,
  }));
  const images = uniqueCatalogImages([...leadImages, ...product.images]);
  return { ...product, featuredImage: images[0], images };
}

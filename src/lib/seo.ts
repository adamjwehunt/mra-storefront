import type { Metadata } from "next";
import { shopifyCdnUrl, isShopifyCdnUrl } from "@/lib/images/loader";
import type { CatalogImage, CatalogProduct } from "@/lib/catalog/types";
import { absoluteUrl, SITE_DESCRIPTION, ETSY_SHOP_URL, SHOW_ETSY_LINKS, SITE_INSTAGRAM_URL, SITE_NAME, SITE_OG_IMAGE } from "@/lib/site";

const TITLE_SUFFIX = ` | ${SITE_NAME}`;
const TITLE_BUDGET = 60;
const MIN_SHORT_TITLE = 15;
// After ":" the tail is often the distinguishing name ("Ghost Art Print: Stairway to
// Beyond"), so a generic head is not enough on its own: keep the full title instead.
const MIN_SHORT_TITLE_AFTER_COLON = 25;

type SocialImage = { url: string; width?: number; height?: number; alt?: string };

export type PageMetadataInput = {
  /** Page title without the site name; the layout template appends it. */
  title: string;
  description: string;
  /** Canonical path, e.g. "/about". Used for alternates and og:url. */
  path: string;
  image?: SocialImage;
  robots?: Metadata["robots"];
};

/** Per-route metadata with its own canonical, Open Graph and Twitter card. */
export function pageMetadata({ title, description, path, image = SITE_OG_IMAGE, robots }: PageMetadataInput): Metadata {
  const socialTitle = `${title}${TITLE_SUFFIX}`;
  return {
    title,
    description,
    alternates: { canonical: path },
    ...(robots ? { robots } : {}),
    openGraph: { type: "website", siteName: SITE_NAME, title: socialTitle, description, url: path, images: [image] },
    twitter: { card: "summary_large_image", title: socialTitle, description, images: [image.url] },
  };
}

/**
 * Page title for a product. The display title is already size-stripped. When the
 * full "<title> | Marisa Rivera Art" would pass 60 characters, an Etsy-style tail
 * after the first " | " or ":" is dropped (title tag only; the H1 is unchanged).
 */
export function productPageTitle(displayTitle: string) {
  const title = displayTitle.replace(/\s*(?:\||-)\s*Marisa Rivera Art\s*$/i, "").trim();
  if (title.length + TITLE_SUFFIX.length <= TITLE_BUDGET) return title;
  const separator = title.search(/\s\|\s|:/);
  if (separator < 0) return title;
  const minimum = title[separator] === ":" ? MIN_SHORT_TITLE_AFTER_COLON : MIN_SHORT_TITLE;
  return separator >= minimum ? title.slice(0, separator).trim() : title;
}

/** Shopify originals are ~2250px; social cards only need 1200. Other URLs pass through. */
export function socialImageFor(image: CatalogImage | null): SocialImage | undefined {
  if (!image) return undefined;
  if (!isShopifyCdnUrl(image.url)) {
    return { url: image.url, width: image.width ?? undefined, height: image.height ?? undefined, alt: image.alt };
  }
  const width = 1200;
  const height = image.width && image.height ? Math.round((image.height / image.width) * width) : undefined;
  return { url: shopifyCdnUrl(image.url, width), width, height, alt: image.alt };
}

const ORGANIZATION_ID = () => `${absoluteUrl("/")}#organization`;
const PERSON_ID = () => `${absoluteUrl("/")}#person`;
const WEBSITE_ID = () => `${absoluteUrl("/")}#website`;

/** Organization, Person and WebSite for the whole site, as a single graph. */
export function buildSiteJsonLd() {
  const sameAs = [SITE_INSTAGRAM_URL, ...(SHOW_ETSY_LINKS ? [ETSY_SHOP_URL] : [])];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": ORGANIZATION_ID(),
        name: SITE_NAME,
        url: absoluteUrl("/"),
        logo: absoluteUrl("/images/brand/marisa-rivera-art-banner.png"),
        sameAs,
        founder: { "@id": PERSON_ID() },
      },
      {
        "@type": "Person",
        "@id": PERSON_ID(),
        name: "Marisa Rivera",
        jobTitle: "Artist",
        url: absoluteUrl("/about"),
        sameAs: [SITE_INSTAGRAM_URL],
        worksFor: { "@id": ORGANIZATION_ID() },
      },
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID(),
        name: SITE_NAME,
        url: absoluteUrl("/"),
        description: SITE_DESCRIPTION,
        publisher: { "@id": ORGANIZATION_ID() },
      },
    ],
  };
}

/** CollectionPage + ItemList for a page of shop products. */
export function buildCollectionJsonLd({ name, description, path, products, startPosition = 1 }: { name: string; description: string; path: string; products: Pick<CatalogProduct, "handle" | "title">[]; startPosition?: number }) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name,
    description,
    url: absoluteUrl(path),
    isPartOf: { "@id": WEBSITE_ID() },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: products.length,
      itemListElement: products.map((product, index) => ({
        "@type": "ListItem",
        position: startPosition + index,
        url: absoluteUrl(`/products/${product.handle}`),
        name: product.title,
      })),
    },
  };
}

/** Formats a Shopify money amount as a fixed two-decimal string ("16.00"). */
export function formatOfferPrice(amount: string | number) {
  const value = Number(amount);
  return Number.isFinite(value) ? value.toFixed(2) : String(amount);
}

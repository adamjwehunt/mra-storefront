export const siteUrl = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://marisariveraart.com");

export const SITE_NAME = "Marisa Rivera Art";
export const HOME_TITLE = "Marisa Rivera Art — Spooky-cute art prints, stickers & pins";
export const SITE_INSTAGRAM_URL = "https://www.instagram.com/marisariveraart/";
export const ETSY_SHOP_URL = "https://www.etsy.com/shop/MarisaRiveraArt";
/** Etsy links are hidden for now; set to true to restore the footer link and Organization sameAs entry. */
export const SHOW_ETSY_LINKS = false;
export const SITE_DESCRIPTION = "Spooky-cute cats, ghosts and pumpkins by artist Marisa Rivera: art prints, stickers, pins and cards, plus a portfolio of digital illustration.";
/** Default social-share image: an approved portfolio piece (see src/lib/artwork/approved-artwork.ts). */
export const SITE_OG_IMAGE = {
  url: "/images/portfolio/approved/artwork-3-1200w.webp",
  width: 1200,
  height: 1200,
  alt: "Placeholder artwork.",
};

export function absoluteUrl(path: string) {
  return new URL(path, siteUrl).toString();
}

export function descriptionExcerpt(value: string, limit = 160) {
  const compact = value.replace(/\s+/g, " ").trim();
  return compact.length <= limit ? compact : `${compact.slice(0, limit - 1).trimEnd()}…`;
}

export function plainTextFromHtml(value: string) {
  return value
    .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6])\b[^>]*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/\s+/g, " ")
    .trim();
}

export function jsonLd(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");
}

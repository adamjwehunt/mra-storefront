function plainLinkText(value: string) {
  return value.replace(/<[^>]*>/g, " ").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ").trim();
}

function isProductPath(href: string) {
  try {
    return new URL(href, "https://marisariveraart.com").pathname.startsWith("/products/");
  } catch {
    return false;
  }
}

/**
 * Some listings were uploaded with entity-encoded text, so their HTML carries
 * double-encoded entities ("&amp;#39;") that render literally. Repair them.
 */
export function repairDoubleEncodedEntities(descriptionHtml: string) {
  return descriptionHtml.replace(/&amp;(#\d+|#x[0-9a-f]+|amp|quot|apos|lt|gt|nbsp);/gi, "&$1;");
}

const INSTAGRAM_MENTION = /@marisariveraart\b/gi;
const INSTAGRAM_LINK = '<a href="https://www.instagram.com/marisariveraart/" target="_blank" rel="noreferrer">@marisariveraart</a>';

/** Links @marisariveraart mentions outside existing anchors and attributes. */
export function linkInstagramMentions(descriptionHtml: string) {
  return descriptionHtml
    .split(/(<a\b[\s\S]*?<\/a>|<[^>]*>)/gi)
    .map((segment) => segment.startsWith("<") ? segment : segment.replace(INSTAGRAM_MENTION, INSTAGRAM_LINK))
    .join("");
}

const LISTING_SIZE = String.raw`(?:an?|the)\s+\d+(?:\.\d+)?\s*[x×]\s*\d+(?:\.\d+)?\s*(?:print|size)`;
const THIS_LISTING_SENTENCE = new RegExp(String.raw`This listing is for ${LISTING_SIZE}\.?`, "gi");
const SIBLING_LISTING_SENTENCE = new RegExp(String.raw`For ${LISTING_SIZE},?\s*go here:?\s*(?:<a\b[^>]*>[\s\S]*?</a>|https?://[^\s<]+|/products/[^\s<]+)\.?`, "gi");

/**
 * Art prints are now a single product with a Size option, so sentences that pin
 * one size or point at a sibling size listing no longer apply.
 */
export function removeSizeListingSentences(descriptionHtml: string) {
  return descriptionHtml
    .replace(SIBLING_LISTING_SENTENCE, "")
    .replace(THIS_LISTING_SENTENCE, "")
    .replace(/<p>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>\s*/gi, "")
    .replace(/(<p>)\s+/gi, "$1")
    .replace(/\s+(<\/p>)/gi, "$1");
}

const ETSY_LINK = String.raw`(?:<a\b[^>]*href=(["'])https?://(?:www\.)?etsy\.com[^"']*\1[^>]*>[\s\S]*?</a>|https?://(?:www\.)?etsy\.com[^\s<]*)`;
const ETSY_LINK_SENTENCE = new RegExp(String.raw`(?:[A-Z][^<>.!?:]*:\s*)?` + ETSY_LINK + String.raw`\.?`, "gi");

/** Drops Etsy links (and the "go here:" lead-in) pasted into Shopify descriptions. */
export function removeEtsyLinks(descriptionHtml: string) {
  return descriptionHtml
    .replace(ETSY_LINK_SENTENCE, "")
    .replace(/<p>(?:\s|&nbsp;|<br\s*\/?>)*<\/p>\s*/gi, "")
    .replace(/(<p>)\s+/gi, "$1")
    .replace(/\s+(<\/p>)/gi, "$1");
}

const LIST_MARKER = /^-\s+(?=\S)/;

/**
 * Shopify descriptions often carry hand-typed bullets: one paragraph whose
 * lines (split by <br>) start with "- ". Turn runs of those lines into a real
 * list; any other lines in the paragraph stay as paragraphs, in order.
 */
export function convertDashListsToHtml(descriptionHtml: string) {
  return descriptionHtml.replace(/<p>([\s\S]*?)<\/p>/gi, (match, inner: string) => {
    const lines = inner.split(/<br\s*\/?>/i).map((line) => line.trim());
    if (!lines.some((line) => LIST_MARKER.test(line))) return match;
    const out: string[] = [];
    let prose: string[] = [];
    let items: string[] = [];
    const flushProse = () => { if (prose.length) out.push(`<p>${prose.join("<br>")}</p>`); prose = []; };
    const flushItems = () => { if (items.length) out.push(`<ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>`); items = []; };
    for (const line of lines) {
      if (!line) continue;
      if (LIST_MARKER.test(line)) { flushProse(); items.push(line.replace(LIST_MARKER, "")); }
      else { flushItems(); prose.push(line); }
    }
    flushProse();
    flushItems();
    return out.join("");
  });
}

/** Replaces pasted product paths with a useful, short link label. */
export function presentProductDescription(descriptionHtml: string) {
  const repaired = removeEtsyLinks(removeSizeListingSentences(repairDoubleEncodedEntities(descriptionHtml))).replace(/(<a\b[^>]*\bhref=(["'])([^"']+)\2[^>]*>)([\s\S]*?)(<\/a>)/gi, (match, opening, _quote, href, content, closing) => {
    const label = plainLinkText(content);
    const isPathLabel = label.includes("/products/") || /^https?:\/\//i.test(label) || label === href;
    return isProductPath(href) && isPathLabel ? `${opening}go here${closing}` : match;
  });
  return linkInstagramMentions(convertDashListsToHtml(repaired));
}

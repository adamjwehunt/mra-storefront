import type { CatalogProduct } from "@/lib/catalog/types";

/**
 * Meta-description text for products.
 *
 * Shopify descriptions were imported with an Etsy-style tail ("About this
 * print: - Matte finish - Signed on the back" plus an Instagram call to action).
 * That is useful on the page but makes a poor search snippet, so it is removed
 * from META text only. The visible description is untouched.
 */

const META_LIMIT = 155;
const MIN_USEFUL_LENGTH = 70;

const INSTAGRAM_CTA = /For more [^.!?]*?follow me on Instagram:?\s*@?marisariveraart\.?/gi;
const LIST_HEADING = /\b(?:About this [A-Za-z]+|[A-Z][A-Za-z ]{1,30} Details):/;
// A hyphen bullet at the start of the text or straight after a finished sentence.
const BULLET_START = /(?:^|(?<=[.!?]))\s*-\s+\S/;

/** Strips the listing boilerplate (feature bullets, headings, Instagram CTA) from plain text. */
export function cleanMetaSourceText(text: string) {
  let value = text.replace(/\s+/g, " ").trim().replace(INSTAGRAM_CTA, " ");
  const heading = value.search(LIST_HEADING);
  if (heading >= 0) value = value.slice(0, heading);
  const bullet = value.search(BULLET_START);
  if (bullet >= 0) value = value.slice(0, bullet);
  return value.replace(/\s+/g, " ").trim();
}

/**
 * Cuts at the last sentence boundary within `limit`. When even the first
 * sentence is too long, cuts at a word boundary and only then adds an ellipsis.
 */
export function truncateAtSentence(text: string, limit = META_LIMIT) {
  const compact = text.replace(/\s+/g, " ").trim();
  if (compact.length <= limit) return compact;
  const sentences = compact.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g) ?? [compact];
  let result = "";
  for (const sentence of sentences) {
    const next = `${result}${result ? " " : ""}${sentence.trim()}`;
    if (next.length > limit) break;
    result = next;
  }
  if (result) return result;
  const cut = compact.slice(0, limit - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > limit * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:–—-]+$/, "")}…`;
}

/** Print sizes ("5×7", "8×10") offered through the product's Size option. */
export function printSizeValues(variants: CatalogProduct["variants"]) {
  const sizes: string[] = [];
  for (const variant of variants) {
    for (const option of variant.selectedOptions) {
      if (option.name.trim().toLowerCase() !== "size") continue;
      const match = option.value.match(/^\s*(\d+(?:\.\d+)?)\s*[x×]\s*(\d+(?:\.\d+)?)/i);
      if (!match) continue;
      const size = `${match[1]}×${match[2]}`;
      if (!sizes.includes(size)) sizes.push(size);
    }
  }
  return sizes;
}

function joinSizes(sizes: string[]) {
  if (sizes.length <= 1) return sizes[0] ?? "";
  return `${sizes.slice(0, -1).join(", ")} and ${sizes[sizes.length - 1]}`;
}

/** A factual sentence derived only from the Size option, or null if none applies. */
export function sizeSupplement(variants: CatalogProduct["variants"]) {
  const sizes = printSizeValues(variants);
  return sizes.length ? `Signed art print by Marisa Rivera, available in ${joinSizes(sizes)}.` : null;
}

export function metaDescriptionFromText(text: string, variants: CatalogProduct["variants"] = []) {
  const base = truncateAtSentence(cleanMetaSourceText(text));
  if (base.length >= MIN_USEFUL_LENGTH) return base;
  const supplement = sizeSupplement(variants);
  if (!supplement) return base;
  const combined = base ? `${base} ${supplement}` : supplement;
  return combined.length <= 180 ? combined : base || supplement;
}

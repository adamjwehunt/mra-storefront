import { portfolio } from "@/lib/portfolio";
import type { Artwork } from "@/lib/portfolio";

/**
 * Editorial image placements — the one place to control which approved
 * artworks appear on the homepage, About, and Contact.
 *
 * Slugs refer to records in src/lib/artwork/approved-artwork.ts. Unknown,
 * unapproved, or imageless slugs are ignored (fail closed) and the page falls
 * back to sensible defaults, so a typo can never break a page.
 *
 */
export const editorialPlacements: { home: string[]; about: string; contact: string[] } = {
  // Homepage grid order. Listed works come first in this order; any remaining
  // approved works follow in manifest order. The grid shows six slots.
  home: [
    "artwork-1",
    "artwork-2",
    "artwork-3",
    "artwork-4",
    "artwork-5",
    "artwork-6",
  ],
  // About lead image. Portrait orientation fits the page best. Kept distinct
  // from the first homepage/work artwork and the contact lead.
  about: "artwork-5",
  // Contact stack: first two render above the copy, the third below it.
  // Portrait orientation fits the 4:5 frames best.
  contact: [
    "artwork-2",
    "artwork-4",
    "artwork-6",
  ],
};

function withImage(artwork: Artwork | undefined): artwork is Artwork {
  return Boolean(artwork?.image);
}

function resolvePlacedArtworks(slugs: string[], source: Artwork[]) {
  const bySlug = new Map(source.map((artwork) => [artwork.slug, artwork]));
  const seen = new Set<string>();
  const placed: Artwork[] = [];
  for (const slug of slugs) {
    const artwork = bySlug.get(slug);
    if (!withImage(artwork) || seen.has(artwork.slug)) continue;
    seen.add(artwork.slug);
    placed.push(artwork);
  }
  return { placed, seen };
}

/** Homepage grid: configured order first, remaining works after. */
export function homePortfolio(source: Artwork[] = portfolio): Artwork[] {
  const { placed, seen } = resolvePlacedArtworks(editorialPlacements.home, source);
  return [...placed, ...source.filter((artwork) => !seen.has(artwork.slug))];
}

/** About lead artwork; falls back to the first portrait with an image. */
export function aboutArtwork(source: Artwork[] = portfolio): Artwork | undefined {
  const { placed } = resolvePlacedArtworks([editorialPlacements.about], source);
  return placed[0] ?? source.find((artwork) => artwork.orientation === "portrait" && artwork.image);
}

/** Contact stack of three; backfills with unused portraits when needed. */
export function contactArtworks(source: Artwork[] = portfolio): Artwork[] {
  const { placed, seen } = resolvePlacedArtworks(editorialPlacements.contact, source);
  const backfill = source.filter((artwork) => !seen.has(artwork.slug) && artwork.orientation === "portrait" && artwork.image);
  return [...placed, ...backfill].slice(0, 3);
}

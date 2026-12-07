import { approvedArtwork } from "./portfolio/approved-artwork";
import { rawArtworkRecords } from "./artwork/approved-artwork";
import { isPublishableArtwork } from "./artwork/overrides";
import type { Artwork, ApprovedArtwork } from "./portfolio/types";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

export type { Artwork, ApprovedArtwork } from "./portfolio/types";

export const APPROVED_ARTWORK_DIRECTORY = "/images/portfolio/approved/";

export function isLocalPortfolioImage(image: string | null): image is string {
  return typeof image === "string" && image.startsWith("/images/") && !/instagram\.com|cdninstagram\.com|^https?:\/\//i.test(image);
}

// Serverless runtimes (Cloudflare Workers) have no usable filesystem: probing
// there would silently reject every approved artwork and fall back to mock
// frames. Detect a real filesystem once; without one, trust the manifest —
// raw-art:manifest-check and the test suite verify the files at commit time.
const hasUsableFilesystem = (() => {
  try { return existsSync(resolve(process.cwd(), "public")); } catch { return false; }
})();

export function localPortfolioImageExists(image: string | null) {
  if (!isLocalPortfolioImage(image)) return false;
  if (!hasUsableFilesystem) return true;
  return existsSync(resolve(process.cwd(), "public", image.slice(1)));
}

export function isCompleteApprovedArtwork(artwork: Artwork, imageExists = localPortfolioImageExists): artwork is ApprovedArtwork {
  return artwork.approvalStatus === "approved"
    && artwork.source === "approved-local"
    && typeof artwork.image === "string"
    && artwork.image.startsWith(APPROVED_ARTWORK_DIRECTORY)
    && [artwork.title, artwork.slug, artwork.alt, artwork.medium, artwork.year, artwork.dimensions, artwork.category, artwork.description, artwork.provenanceNote].every((value) => value.trim().length > 0)
    && imageExists(artwork.image);
}

const temporaryPortfolioFrames: Artwork[] = [
  {
    slug: "ghost-garden",
    title: "Ghost Garden",
    category: "Illustration",
    year: "2026",
    dimensions: "Temporary crop: 4:5",
    medium: "Temporary placeholder",
    orientation: "portrait",
    image: null,
    alt: "Mock portfolio frame for Ghost Garden.",
    description: "Mock portfolio frame. Replace with approved Marisa Rivera artwork and metadata.",
    provenanceNote: "Neutral mock frame; not Marisa Rivera artwork.",
    approvalStatus: "temporary",
    source: "mock-placeholder",
  },
  {
    slug: "oak-moon",
    title: "Oak Moon",
    category: "Illustration",
    year: "2026",
    dimensions: "Temporary crop: 1:1",
    medium: "Temporary placeholder",
    orientation: "square",
    image: null,
    alt: "Mock portfolio frame for Oak Moon.",
    description: "Mock portfolio frame. Replace with approved Marisa Rivera artwork and metadata.",
    provenanceNote: "Neutral mock frame; not Marisa Rivera artwork.",
    approvalStatus: "temporary",
    source: "mock-placeholder",
  },
  {
    slug: "pumpkin-field",
    title: "Pumpkin Field",
    category: "Illustration",
    year: "2026",
    dimensions: "Temporary crop: 3:2",
    medium: "Temporary placeholder",
    orientation: "landscape",
    image: null,
    alt: "Mock portfolio frame for Pumpkin Field.",
    description: "Mock portfolio frame. Replace with approved Marisa Rivera artwork and metadata.",
    provenanceNote: "Neutral mock frame; not Marisa Rivera artwork.",
    approvalStatus: "temporary",
    source: "mock-placeholder",
  },
  {
    slug: "moth-study",
    title: "Moth Study",
    category: "Sketchbook",
    year: "2026",
    dimensions: "Temporary crop: 4:5",
    medium: "Temporary placeholder",
    orientation: "portrait",
    image: null,
    alt: "Mock portfolio frame for Moth Study.",
    description: "Mock portfolio frame. Replace with approved Marisa Rivera artwork and metadata.",
    provenanceNote: "Neutral mock frame; not Marisa Rivera artwork.",
    approvalStatus: "temporary",
    source: "mock-placeholder",
  },
  {
    slug: "night-companion",
    title: "Night Companion",
    category: "Illustration",
    year: "2026",
    dimensions: "Temporary crop: 1:1",
    medium: "Temporary placeholder",
    orientation: "square",
    image: null,
    alt: "Mock portfolio frame for Night Companion.",
    description: "Mock portfolio frame. Replace with approved Marisa Rivera artwork and metadata.",
    provenanceNote: "Neutral mock frame; not Marisa Rivera artwork.",
    approvalStatus: "temporary",
    source: "mock-placeholder",
  },
  {
    slug: "harvest-walk",
    title: "Harvest Walk",
    category: "Illustration",
    year: "2026",
    dimensions: "Temporary crop: 3:2",
    medium: "Temporary placeholder",
    orientation: "landscape",
    image: null,
    alt: "Mock portfolio frame for Harvest Walk.",
    description: "Mock portfolio frame. Replace with approved Marisa Rivera artwork and metadata.",
    provenanceNote: "Neutral mock frame; not Marisa Rivera artwork.",
    approvalStatus: "temporary",
    source: "mock-placeholder",
  },
];

// Temporary frames follow an editorial landscape/portrait, three-up, then
// full-width rhythm. Approved artwork will replace this provisional ordering.
export const temporaryPortfolio: Artwork[] = [temporaryPortfolioFrames[2], temporaryPortfolioFrames[0], temporaryPortfolioFrames[1], temporaryPortfolioFrames[3], temporaryPortfolioFrames[4], temporaryPortfolioFrames[5]];

/** Temporary mock frames only backfill the editorial grid while fewer approved works exist than it needs. */
const EDITORIAL_GRID_SIZE = 6;

export function buildPortfolio(approved: Artwork[], temporary: Artwork[], imageExists = localPortfolioImageExists) {
  const completeApprovedArtwork = approved.filter((artwork) => isCompleteApprovedArtwork(artwork, imageExists));
  if (completeApprovedArtwork.length >= EDITORIAL_GRID_SIZE) return completeApprovedArtwork;
  const approvedSlugs = new Set(completeApprovedArtwork.map((artwork) => artwork.slug));
  return [...completeApprovedArtwork, ...temporary.filter((artwork) => !approvedSlugs.has(artwork.slug))];
}

export function portfolioArtworkFromRawRecords(): ApprovedArtwork[] {
  return rawArtworkRecords.filter((record) => isPublishableArtwork(record)).map((record) => ({
    title: record.title,
    slug: record.slug,
    alt: record.altText,
    image: record.publicImageUrl,
    orientation: record.orientation,
    medium: record.medium,
    year: record.year,
    dimensions: record.dimensions,
    category: record.category,
    description: record.description,
    provenanceNote: record.provenanceNote,
    approvalStatus: "approved",
    source: "approved-local",
  }));
}

export const portfolio = buildPortfolio([...portfolioArtworkFromRawRecords(), ...approvedArtwork], temporaryPortfolio);

export function getArtwork(slug: string) {
  return portfolio.find((artwork) => artwork.slug === slug);
}

import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { buildPortfolio, isCompleteApprovedArtwork, isLocalPortfolioImage, portfolio, temporaryPortfolio } from "./portfolio";
import type { Artwork } from "./portfolio/types";

describe("portfolio source records", () => {
  it("uses approved local images or neutral mock frames and never remote URLs", () => {
    for (const artwork of portfolio) {
      if (artwork.image) {
        expect(artwork.image).toMatch(/^\/images\//);
        expect(artwork.image).not.toMatch(/instagram\.com|cdninstagram\.com/i);
        expect(existsSync(resolve(process.cwd(), "public", artwork.image.slice(1)))).toBe(true);
      } else {
        expect(artwork.source).toBe("mock-placeholder");
      }
    }
  });

  it("shows only approved work once the editorial grid is filled", () => {
    expect(temporaryPortfolio.every((artwork) => artwork.approvalStatus === "temporary")).toBe(true);
    expect(portfolio.length).toBeGreaterThanOrEqual(6);
    expect(portfolio.every((artwork) => artwork.approvalStatus === "approved" && artwork.source === "approved-local")).toBe(true);
    expect(new Set(portfolio.map((artwork) => artwork.slug)).size).toBe(portfolio.length);
  });

  it("replaces a temporary record only with a complete local approved record", () => {
    const approved: Artwork = {
      ...temporaryPortfolio[0],
      title: "Approved Ghost Garden",
      alt: "An approved description of Ghost Garden.",
      image: "/images/portfolio/approved/ghost-garden.jpg",
      medium: "Ink and watercolor",
      year: "2024",
      dimensions: "8 × 10 in",
      category: "Illustration",
      description: "Artist-approved description.",
      provenanceNote: "Supplied directly by Marisa.",
      approvalStatus: "approved",
      source: "approved-local",
    };
    expect(isCompleteApprovedArtwork(approved, () => true)).toBe(true);
    expect(buildPortfolio([approved], temporaryPortfolio, () => true).find((artwork) => artwork.slug === approved.slug)).toEqual(approved);

    const incomplete = { ...approved, dimensions: "" };
    expect(isCompleteApprovedArtwork(incomplete, () => true)).toBe(false);
    expect(buildPortfolio([incomplete], temporaryPortfolio, () => true).find((artwork) => artwork.slug === approved.slug)).toEqual(temporaryPortfolio[0]);
    expect(buildPortfolio([approved], temporaryPortfolio, () => false).find((artwork) => artwork.slug === approved.slug)).toEqual(temporaryPortfolio[0]);
  });

  it("rejects remote and Instagram image paths before they can enter portfolio data", () => {
    expect(isLocalPortfolioImage("https://cdninstagram.com/image.jpg")).toBe(false);
    expect(isLocalPortfolioImage("https://example.com/art.jpg")).toBe(false);
    expect(isLocalPortfolioImage("/images/portfolio/approved/art.jpg")).toBe(true);
    expect(isLocalPortfolioImage(null)).toBe(false);
  });
});

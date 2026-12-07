import { describe, expect, it } from "vitest";
import { aboutArtwork, contactArtworks, editorialPlacements, homePortfolio } from "./placements";
import { portfolio } from "@/lib/portfolio";
import type { Artwork } from "@/lib/portfolio";

function fakeArtwork(slug: string, orientation: Artwork["orientation"] = "portrait", image: string | null = `/images/portfolio/approved/${slug}-1600w.webp`): Artwork {
  return {
    slug, title: slug, category: "Illustration", year: "2024", dimensions: "4:5",
    medium: "Digital illustration", orientation, image,
    alt: `${slug} alt`, description: "d", provenanceNote: "p",
    approvalStatus: "approved", source: "approved-local",
  };
}

describe("editorial placements", () => {
  it("keeps every configured slug resolvable against the live portfolio", () => {
    const slugs = new Set(portfolio.map((artwork) => artwork.slug));
    for (const slug of [...editorialPlacements.home, editorialPlacements.about, ...editorialPlacements.contact]) {
      expect(slugs.has(slug), `configured slug ${slug} is not in the portfolio`).toBe(true);
    }
  });

  it("orders the homepage by configuration and appends unlisted works", () => {
    const source = [fakeArtwork("a"), fakeArtwork("b"), fakeArtwork(editorialPlacements.home[1]), fakeArtwork(editorialPlacements.home[0])];
    const result = homePortfolio(source);
    expect(result.map((artwork) => artwork.slug)).toEqual([editorialPlacements.home[0], editorialPlacements.home[1], "a", "b"]);
  });

  it("ignores unknown or imageless slugs instead of breaking a page", () => {
    const source = [fakeArtwork("only-portrait"), fakeArtwork(editorialPlacements.about, "portrait", null)];
    expect(homePortfolio(source).map((artwork) => artwork.slug)).toContain("only-portrait");
    expect(aboutArtwork(source)?.slug).toBe("only-portrait");
  });

  it("resolves the configured About artwork when it exists", () => {
    expect(aboutArtwork()?.slug).toBe(editorialPlacements.about);
    expect(aboutArtwork()?.image).toBeTruthy();
  });

  it("returns three unique contact artworks with portrait backfill", () => {
    const live = contactArtworks();
    expect(live.map((artwork) => artwork.slug)).toEqual(editorialPlacements.contact);
    const sparse = [fakeArtwork("p1"), fakeArtwork("p2"), fakeArtwork("square-one", "square"), fakeArtwork("p3")];
    const backfilled = contactArtworks(sparse);
    expect(backfilled).toHaveLength(3);
    expect(new Set(backfilled.map((artwork) => artwork.slug)).size).toBe(3);
    expect(backfilled.every((artwork) => artwork.orientation === "portrait")).toBe(true);
  });
});

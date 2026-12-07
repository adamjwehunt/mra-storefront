import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { portfolio } from "@/lib/portfolio";
import { artworkOverlayMetadata, PortfolioGrid } from "./portfolio-grid";

describe("portfolio grid and skeleton parity", () => {
  it("uses editorial slots and orientation frames with hover metadata", () => {
    const finalMarkup = renderToStaticMarkup(<PortfolioGrid artworks={portfolio} gallery />);
    const slots = Array.from({ length: portfolio.length }, (_, index) => `data-layout-slot="${(index % 6) + 1}"`);
    for (const slot of slots) expect(finalMarkup).toContain(slot);
    for (const artwork of portfolio) expect(finalMarkup).toContain(`art-tile--${artwork.orientation}`);
    expect(finalMarkup).not.toContain("art-tile__caption");
    expect(finalMarkup.match(/art-tile__overlay/g)).toHaveLength(portfolio.length * 3);
    expect(finalMarkup).toContain("Artwork 1");
  });

  it("normalizes overlay titles and dates from derivative filenames", () => {
    expect(artworkOverlayMetadata({ ...portfolio[2], title: "Moon Garden", slug: "moon-garden-2024-11-26", image: "/images/portfolio/approved/moon-garden-2024-11-26-1600w.webp" })).toEqual({ title: "Moon Garden", date: "November 26, 2024" });
  });

  it("prioritises one image and eager-loads the mobile-fold pair; the rest stay lazy", () => {
    const markup = renderToStaticMarkup(<PortfolioGrid artworks={portfolio} gallery />);
    // Exactly one <img> is fetchpriority=high (index 0 — desktop LCP + preload).
    expect((markup.match(/<img[^>]*\bfetchpriority="high"/gi) ?? []).length).toBe(1);
    // The first two artworks (mobile fold) are NOT lazy: index 0 via priority,
    // index 1 via loading="eager". This is what stops the mobile LCP (index 1)
    // from being lazy-delayed.
    expect((markup.match(/\bloading="eager"/g) ?? []).length).toBe(1); // index 1 (index 0 uses priority, no explicit loading)
    // The remaining artworks stay lazy.
    expect((markup.match(/loading="lazy"/g) ?? []).length).toBe(portfolio.length - 2);
  });
});

import { describe, expect, it } from "vitest";
import { compareNavigationGeometry, discoverRepresentativePaths, summarizeAxeResult } from "./a11y.mjs";

describe("accessibility audit helpers", () => {
  it("discovers representative product, artwork, and filtered-shop paths", () => {
    expect(discoverRepresentativePaths({
      sitemap: "<url><loc>https://example.test/products/moon-cat</loc></url>",
      home: '<a href="/work/ghost-garden">View</a>',
      shop: '<a href="/shop?tag=Ghost&amp;Moon">Filter</a>',
    })).toEqual({
      product: "/products/moon-cat",
      artwork: "/work/ghost-garden",
      filteredShop: "/shop?tag=Ghost&Moon",
    });
  });

  it("keeps axe output concise and bounded to five targets per violation", () => {
    const result = summarizeAxeResult({
      route: "/shop",
      state: "default",
      viewport: "desktop",
      result: {
        violations: [{
          id: "color-contrast",
          impact: "serious",
          description: "contrast",
          helpUrl: "https://example.test/help",
          nodes: Array.from({ length: 7 }, (_, index) => ({ target: [`.item-${index}`] })),
        }],
        passes: [{}, {}],
        incomplete: [{}],
      },
    });
    expect(result.violations[0]).toMatchObject({
      id: "color-contrast",
      nodes: 7,
      targets: [".item-0", ".item-1", ".item-2", ".item-3", ".item-4"],
    });
    expect(result.passes).toBe(2);
    expect(result.incomplete).toBe(1);
  });

  it("rejects cart hydration that changes navigation centers or widths", () => {
    const stable = [
      { center: 100, width: 50 },
      { center: 200, width: 94 },
    ];
    expect(compareNavigationGeometry(stable, [
      { center: 100.05, width: 50 },
      { center: 200, width: 94.05 },
    ])).toMatchObject({ passed: true, itemCount: 2 });
    expect(compareNavigationGeometry(stable, [
      { center: 100, width: 50 },
      { center: 202, width: 98 },
    ])).toMatchObject({ passed: false, maxCenterDelta: 2, maxWidthDelta: 4 });
  });
});

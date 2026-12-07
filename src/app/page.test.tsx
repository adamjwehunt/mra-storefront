import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getProducts: vi.fn().mockResolvedValue({ status: "ready", products: [] }) }));

vi.mock("@/lib/catalog", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/catalog")>();
  return { ...actual, getCatalogAdapter: () => ({ getProducts: mocks.getProducts }) };
});

import Home from "./page";

describe("Home", () => {
  it("leads with work instead of the removed marketing hero copy", async () => {
    const markup = renderToStaticMarkup(await Home());
    expect(markup).not.toContain("Illustration &amp; small goods");
    expect(markup).not.toContain("Spooks, nature");
    expect(markup).not.toContain("Bright, quietly strange things for ordinary days.");
    expect(markup).not.toContain("See the work");
    expect(markup).not.toContain("Visit the shop");
    expect(markup).not.toContain("/products/");
    expect(markup).toContain("<h1");
    expect(markup).toContain("Illustration and art by Marisa Rivera");
    expect(markup).toContain('aria-label="View Artwork 1"');
    expect(markup).toContain('aria-label="View Artwork 6"');
    expect(markup).not.toContain("art-tile__mock");
    expect(markup).not.toContain("Temporary portfolio study");
  });
});

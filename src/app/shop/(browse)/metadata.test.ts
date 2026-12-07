import { describe, expect, it, vi } from "vitest";
import { fixtureCatalog } from "@/lib/catalog/fixture";

vi.mock("@/lib/catalog/products-loader", async () => ({ getProductsForRoute: () => fixtureCatalog.getProducts() }));

import { generateMetadata } from "./page";

describe("shop filter metadata", () => {
  it("keeps the unfiltered shop canonical and indexable", async () => {
    const metadata = await generateMetadata({ searchParams: Promise.resolve({}) });
    expect(metadata.alternates).toEqual({ canonical: "/shop" });
    expect(metadata.robots).toBeUndefined();
    expect(metadata.openGraph).toMatchObject({ title: "Shop | Marisa Rivera Art", url: "/shop" });
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image", title: "Shop | Marisa Rivera Art" });
  });

  it("makes each result page self-canonical", async () => {
    // The fixture catalog is smaller than one page, so a deep page clamps to page 1.
    const clamped = await generateMetadata({ searchParams: Promise.resolve({ page: "9" }) });
    expect(clamped.alternates).toEqual({ canonical: "/shop" });
    expect(clamped.title).toBe("Shop");
  });

  it("canonicalizes tag filters to shop and keeps them out of the index", async () => {
    const metadata = await generateMetadata({ searchParams: Promise.resolve({ tag: "Ghost & Moon" }) });
    expect(metadata.alternates).toEqual({ canonical: "/shop" });
    expect(metadata.robots).toEqual({ index: false, follow: true });
  });

  it("does not treat repeated or blank query values as an indexable filter page", async () => {
    await expect(generateMetadata({ searchParams: Promise.resolve({ tag: ["one", "two"] }) })).resolves.not.toHaveProperty("robots");
    await expect(generateMetadata({ searchParams: Promise.resolve({ tag: "  " }) })).resolves.not.toHaveProperty("robots");
  });
});

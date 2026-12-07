// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InfiniteProductGrid } from "./infinite-product-grid";
import type { CatalogProduct } from "@/lib/catalog";

function product(id: string): CatalogProduct {
  return {
    id, handle: id, title: id, description: "", descriptionHtml: "", availableForSale: true, productType: "Art Print",
    vendor: "Marisa Rivera Art", tags: [], seo: { title: null, description: null },
    featuredImage: { url: "/x.svg", alt: id }, images: [],
    priceRange: { min: { amount: "20.00", currencyCode: "USD" }, max: { amount: "20.00", currencyCode: "USD" } }, variants: [],
  };
}

describe("InfiniteProductGrid accessibility fallback", () => {
  beforeEach(() => {
    // No IntersectionObserver in jsdom: the keyboard/AT path must work without it.
    vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} unobserve() {} });
  });
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("offers a keyboard-reachable Load more button when more pages exist", () => {
    render(<InfiniteProductGrid initialProducts={[product("a")]} initialPage={1} totalPages={3} query={{ category: "prints" }} />);
    expect(screen.getByRole("button", { name: "Load more products" })).toBeTruthy();
  });

  it("has no Load more control on the last page", () => {
    render(<InfiniteProductGrid initialProducts={[product("a")]} initialPage={1} totalPages={1} />);
    expect(screen.queryByRole("button", { name: /load more/i })).toBeNull();
  });

  it("loads and appends the next page when the button is activated", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ products: [product("b"), product("c")], totalPages: 3 }) })));
    render(<InfiniteProductGrid initialProducts={[product("a")]} initialPage={1} totalPages={3} query={{ category: "prints" }} />);

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Load more products" })); });

    expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/api/shop-products?category=prints&page=2"));
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Showing 3 products"));
  });

  it("surfaces a retryable error instead of dead-ending on failure", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    render(<InfiniteProductGrid initialProducts={[product("a")]} initialPage={1} totalPages={3} />);

    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Load more products" })); });

    expect(await screen.findByRole("button", { name: /try again/i })).toBeTruthy();
  });

  it("announces the running total in a polite live region", () => {
    render(<InfiniteProductGrid initialProducts={[product("a"), product("b")]} initialPage={1} totalPages={1} />);
    const status = screen.getByRole("status");
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toContain("Showing 2 products");
  });
});

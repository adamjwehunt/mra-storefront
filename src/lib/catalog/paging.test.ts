import { describe, expect, it } from "vitest";
import { PRODUCTS_PAGE_SIZE, paginate, parsePageParam } from "./paging";

describe("shop paging", () => {
  const items = Array.from({ length: 115 }, (_, index) => index + 1);

  it("parses and clamps page parameters", () => {
    expect(parsePageParam("2")).toBe(2);
    expect(parsePageParam(undefined)).toBe(1);
    expect(parsePageParam("0")).toBe(1);
    expect(parsePageParam("banana")).toBe(1);
    expect(parsePageParam(["3", "4"])).toBe(1);
  });

  it("slices pages of the default size and reports totals", () => {
    const first = paginate(items, 1);
    expect(first.items).toHaveLength(PRODUCTS_PAGE_SIZE);
    expect(first.items[0]).toBe(1);
    expect(first.totalPages).toBe(Math.ceil(115 / PRODUCTS_PAGE_SIZE));
    const last = paginate(items, first.totalPages);
    expect(last.items.at(-1)).toBe(115);
  });

  it("clamps out-of-range pages instead of rendering empty grids", () => {
    expect(paginate(items, 99).page).toBe(Math.ceil(115 / PRODUCTS_PAGE_SIZE));
    expect(paginate([], 5)).toEqual({ items: [], page: 1, totalPages: 1 });
  });
});

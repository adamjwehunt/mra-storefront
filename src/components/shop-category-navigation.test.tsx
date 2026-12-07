// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ShopCategoryNavigation } from "./shop-category-navigation";

describe("ShopCategoryNavigation", () => {
  afterEach(cleanup);

  it("keeps the all-items and category links available on category pages", () => {
    render(<ShopCategoryNavigation activeCategory="prints" categories={[{ handle: "prints", title: "Prints", intro: "" }, { handle: "stickers", title: "Stickers", intro: "" }]} />);
    expect(screen.getByRole("link", { name: "All" }).getAttribute("href")).toBe("/shop");
    expect(screen.getByRole("link", { name: "Prints" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Stickers" }).getAttribute("href")).toBe("/stickers");
  });
});

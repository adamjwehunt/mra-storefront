// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { SiteFooter } from "./site-footer";

describe("site footer policies", () => {
  afterEach(cleanup);

  it("keeps the copyright line and social links alongside a quiet policy nav", () => {
    render(<SiteFooter />);
    expect(screen.getByText("All images and content ©2026 Marisa Rivera Art. All rights reserved.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Marisa Rivera Art on Instagram" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Marisa Rivera Art shop on Etsy" })).toBeNull();
  });

  it("links the four on-site policies, in order, with short labels", () => {
    render(<SiteFooter />);
    const nav = screen.getByRole("navigation", { name: "Store policies" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
      ["Shipping", "/policies/shipping"],
      ["Returns", "/policies/returns"],
      ["Privacy", "/policies/privacy"],
      ["Terms", "/policies/terms"],
    ]);
  });
});

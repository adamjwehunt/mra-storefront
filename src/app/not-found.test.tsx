// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import NotFound, { metadata } from "./not-found";

describe("not-found page", () => {
  afterEach(cleanup);

  it("has its own title, so a missing page does not announce itself as the home page", () => {
    expect(metadata.title).toBe("Page not found");
  });

  it("stays noindex", () => {
    // Unknown paths under a segment with loading.tsx stream a 200 before
    // notFound() can set a status, so this meta tag is the real protection.
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
  });

  it("offers a way back rather than dead-ending", () => {
    render(<NotFound />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain("Page not found");
    expect(screen.getByRole("link", { name: "Back to work" }).getAttribute("href")).toBe("/");
    expect(screen.getByRole("link", { name: "Visit the shop" }).getAttribute("href")).toBe("/shop");
  });
});

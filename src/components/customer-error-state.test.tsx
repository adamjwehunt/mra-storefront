// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CatalogState } from "./catalog-state";
import { CustomerErrorState } from "./customer-error-state";

describe("customer degraded states", () => {
  // Unmount after each test: next/link schedules prefetch work that otherwise
  // fires after jsdom is torn down ("window is not defined").
  afterEach(cleanup);

  it("focuses an accessible heading and offers semantic recovery controls", () => {
    const retry = vi.fn();
    render(<CustomerErrorState title="The shop is temporarily unavailable." message="Please try again." retry={retry} actionHref="/shop" actionLabel="Back to the shop" />);

    const heading = screen.getByRole("heading", { level: 1 });
    expect(document.activeElement).toBe(heading);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(document.querySelector('meta[name="robots"]')?.getAttribute("content")).toContain("noindex");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledOnce();
    expect(screen.getByRole("link", { name: "Back to the shop" }).getAttribute("href")).toBe("/shop");
  });

  it("never renders provider or transport detail in the catalog outage state", () => {
    render(<CatalogState kind="unavailable" message="Shopify GraphQL token=private failed" />);
    expect(screen.getByText("The shop is temporarily unavailable. Please try again in a few minutes.")).toBeTruthy();
    expect(document.body.textContent).not.toContain("Shopify");
    expect(document.body.textContent).not.toContain("private");
  });
});

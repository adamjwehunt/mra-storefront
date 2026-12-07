// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import RootError from "./error";
import ShopError from "./shop/error";
import ProductError from "./products/[handle]/error";

describe("route error boundaries", () => {
  afterEach(cleanup);

  it.each([
    ["root", RootError, "This page is temporarily unavailable."],
    ["shop", ShopError, "The shop is temporarily unavailable."],
    ["product", ProductError, "This item is temporarily unavailable."],
  ])("%s boundary hides error details and resets safely", (_name, Boundary, title) => {
    const reset = vi.fn();
    render(<Boundary error={new Error("token=secret stack detail")} reset={reset} />);
    expect(screen.getByRole("heading", { name: title })).toBeTruthy();
    expect(document.body.textContent).not.toContain("secret");
    expect(document.body.textContent).not.toContain("stack detail");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(reset).toHaveBeenCalledOnce();
  });
});

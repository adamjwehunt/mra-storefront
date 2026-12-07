// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScrollTopLink, shouldScrollTop, useScrollTopAfterNavigation } from "./scroll-top-link";

function Probe() { useScrollTopAfterNavigation(); return <ScrollTopLink href="/stickers">Stickers</ScrollTopLink>; }

describe("shouldScrollTop", () => {
  it("needs a fresh pending click and a changed location", () => {
    expect(shouldScrollTop(null, "/a", 0)).toBe(false);
    expect(shouldScrollTop({ from: "/a", at: 0 }, "/a", 10)).toBe(false); // same URL: nothing navigated yet (or Back/Forward never sets pending)
    expect(shouldScrollTop({ from: "/a", at: 0 }, "/b", 10)).toBe(true);
    expect(shouldScrollTop({ from: "/a", at: 0 }, "/a?page=2", 10)).toBe(true);
    expect(shouldScrollTop({ from: "/a", at: 0 }, "/b", 6000)).toBe(false); // stale
  });
});

describe("ScrollTopLink", () => {
  afterEach(() => { cleanup(); vi.restoreAllMocks(); window.history.replaceState(null, "", "/"); });

  it("scrolls to the top once the location changes after a plain click, and only once", () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    window.history.replaceState(null, "", "/prints");
    const { rerender } = render(<Probe />);
    fireEvent.click(screen.getByRole("link", { name: "Stickers" }));
    rerender(<Probe />);
    expect(scrollTo).not.toHaveBeenCalled(); // URL has not changed yet
    window.history.replaceState(null, "", "/stickers");
    rerender(<Probe />);
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: "instant" });
    rerender(<Probe />);
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it("ignores modified clicks and plain location changes (Back/Forward)", () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    window.history.replaceState(null, "", "/prints");
    const { rerender } = render(<Probe />);
    fireEvent.click(screen.getByRole("link", { name: "Stickers" }), { metaKey: true });
    window.history.replaceState(null, "", "/pins");
    rerender(<Probe />);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

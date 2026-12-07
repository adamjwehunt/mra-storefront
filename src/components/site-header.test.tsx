// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SiteHeaderClient } from "./site-header-client";
import { publishCartStatus } from "./cart-status-events";
import { CART_STATUS_ENDPOINT } from "@/lib/cart/header-summary";

const navigation = vi.hoisted(() => ({ pathname: "/", back: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ back: navigation.back, push: navigation.push }),
}));

const cartStatusResponse = (body: unknown) => ({ ok: true, json: async () => body });

describe("SiteHeaderClient", () => {
  beforeEach(() => {
    navigation.back.mockReset();
    navigation.push.mockReset();
    window.sessionStorage.clear();
    // The static shell asks the server for cart state on mount. Left pending by
    // default so it never races the assertions in tests that pass `cart` directly.
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    Object.defineProperty(window, "scrollY", { configurable: true, writable: true, value: 0 });
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockReturnValue(0);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(290);
  });
  afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); navigation.pathname = "/"; });

  it("uses a centered masthead and renders the cart once as the final primary-nav link", () => {
    render(<SiteHeaderClient cart={{ itemCount: 3, total: "$75" }} />);

    const home = screen.getByRole("link", { name: "Marisa Rivera Art home" });
    expect(home.getAttribute("href")).toBe("/");
    expect(within(home).getByRole("img", { name: "Marisa Rivera Art" }).getAttribute("src")).toContain("marisa-rivera-art-banner.png");
    const desktopNavigation = screen.getByRole("navigation", { name: "Primary navigation" });
    for (const [label, href] of [["Work", "/work"], ["Shop", "/shop"], ["About", "/about"], ["Contact", "/contact"]] as const) {
      expect(within(desktopNavigation).getByRole("link", { name: label }).getAttribute("href")).toBe(href);
    }
    const cart = within(desktopNavigation).getByRole("link", { name: "Cart, 3 items, $75" });
    expect(cart.getAttribute("href")).toBe("/cart");
    expect(cart.hasAttribute("aria-pressed")).toBe(false);
    expect(within(desktopNavigation).getAllByRole("link").at(-1)).toBe(cart);
    expect(document.querySelectorAll('a[href="/cart"]')).toHaveLength(1);
  });

  it("keeps category submenus out of the header", () => {
    render(<SiteHeaderClient cart={{ itemCount: 0, total: null }} />);

    expect(screen.queryByRole("link", { name: "Prints" })).toBeNull();
    expect(screen.queryByRole("button", { name: /shop categories/i })).toBeNull();
    expect(document.querySelector(".shop-menu, .shop-menu__panel, .mobile-nav, .menu-button")).toBeNull();
  });

  it("uses one navigation for every viewport and marks only the genuine current page", () => {
    navigation.pathname = "/shop";
    render(<SiteHeaderClient cart={{ itemCount: 0, total: null }} />);
    expect(screen.getAllByRole("navigation")).toHaveLength(1);
    expect(document.querySelectorAll('a[href="/shop"][aria-current="page"]')).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Cart" }).hasAttribute("aria-current")).toBe(false);
  });

  it.each(["/", "/work", "/work/example-artwork"])("marks Work current throughout the portfolio section at %s", (pathname) => {
    navigation.pathname = pathname;
    render(<SiteHeaderClient cart={{ itemCount: 0, total: null }} />);

    expect(screen.getByRole("link", { name: "Work" }).getAttribute("aria-current")).toBe("page");
    expect(document.querySelectorAll('a[aria-current="page"]')).toHaveLength(1);
  });

  it("keeps Shop current while viewing a product", () => {
    navigation.pathname = "/products/example-print";
    render(<SiteHeaderClient cart={{ itemCount: 0, total: null }} />);

    expect(screen.getByRole("link", { name: "Shop" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Cart" }).hasAttribute("aria-current")).toBe(false);
  });

  it("shows no count badge in the empty state and a badge once the cart has items", async () => {
    render(<SiteHeaderClient cart={{ itemCount: 0, total: null }} />);

    const cart = screen.getByRole("link", { name: "Cart" });
    expect(cart.querySelector(".cart-status__count")).toBeNull();
    expect(cart.textContent).toBe("Cart");
    await act(async () => publishCartStatus({ itemCount: 2, total: "$40" }));
    expect(screen.getByRole("link", { name: "Cart, 2 items, $40" }).querySelector(".cart-status__count")?.textContent).toBe("2");
    expect(screen.getByRole("link", { name: "Cart, 2 items, $40" }).classList.contains("cart-status--has-count")).toBe(true);
    expect(cart.hasAttribute("aria-pressed")).toBe(false);
  });

  it("restores the arrow close control on the cart route without nav-current styling", () => {
    navigation.pathname = "/cart";
    render(<SiteHeaderClient cart={{ itemCount: 2, total: "$40" }} />);

    expect(screen.queryByRole("link", { name: "Cart, 2 items, $40" })).toBeNull();
    const close = screen.getByRole("button", { name: "Close shop" });
    expect(close.classList.contains("cart-status--back")).toBe(true);
    expect(close.hasAttribute("aria-current")).toBe(false);
    expect(close.hasAttribute("aria-pressed")).toBe(false);
    // The visible circle is an inner disc so the button can reserve the count
    // control's full slot width without distorting the circle.
    expect(close.querySelector(".cart-status__disc")?.querySelector("svg")).toBeTruthy();
  });

  it("returns to the cart origin when opened from the navigation", () => {
    render(<SiteHeaderClient cart={{ itemCount: 2, total: "$40" }} />);
    const cartLink = screen.getByRole("link", { name: "Cart, 2 items, $40" });
    cartLink.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(cartLink);
    cleanup();

    navigation.pathname = "/cart";
    render(<SiteHeaderClient cart={{ itemCount: 2, total: "$40" }} />);
    fireEvent.click(screen.getByRole("button", { name: "Close shop" }));

    expect(navigation.back).toHaveBeenCalledOnce();
    expect(navigation.push).not.toHaveBeenCalled();
  });

  it("uses home as the safe fallback for a direct cart visit", () => {
    navigation.pathname = "/cart";
    render(<SiteHeaderClient cart={{ itemCount: 0, total: null }} />);

    fireEvent.click(screen.getByRole("button", { name: "Close shop" }));

    expect(navigation.back).not.toHaveBeenCalled();
    expect(navigation.push).toHaveBeenCalledWith("/");
  });

  it("updates the cart link from a safe action result and bumps on additions", async () => {
    render(<SiteHeaderClient cart={{ itemCount: 0, total: null }} />);

    await act(async () => publishCartStatus({ itemCount: 2, total: "$40" }));

    const widget = screen.getByRole("link", { name: "Cart, 2 items, $40" });
    expect(widget.getAttribute("data-bump")).toBe("true");

    await act(async () => publishCartStatus({ itemCount: 1, total: "$20" }));
    expect(screen.getByRole("link", { name: "Cart, 1 item, $20" }).getAttribute("data-bump")).toBe("false");
  });

  it("fills the reserved cart count from the server without inserting another nav item", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => cartStatusResponse({ itemCount: 12, total: "$240" })));
    render(<SiteHeaderClient />);

    expect(screen.getByRole("link", { name: "Cart status loading" })).toBeTruthy();

    const widget = await screen.findByRole("link", { name: "Cart, 12 items, $240" });
    expect(fetch).toHaveBeenCalledWith(CART_STATUS_ENDPOINT, expect.objectContaining({ credentials: "same-origin", cache: "no-store" }));
    expect(widget.getAttribute("data-bump")).toBe("false");
    expect(document.querySelectorAll('a[href="/cart"]')).toHaveLength(1);
    expect(widget.querySelector(".cart-status__count")?.textContent).toBe("12");
  });

  it("still animates a real addition made after the server fill", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => cartStatusResponse({ itemCount: 1, total: "$20" })));
    render(<SiteHeaderClient />);
    await screen.findByRole("link", { name: "Cart, 1 item, $20" });

    await act(async () => publishCartStatus({ itemCount: 2, total: "$40" }));
    expect(screen.getByRole("link", { name: "Cart, 2 items, $40" }).getAttribute("data-bump")).toBe("true");
  });

  it("leaves the header usable when the cart lookup fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    render(<SiteHeaderClient />);

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(screen.getByRole("navigation", { name: "Primary navigation" })).toBeTruthy();
    expect(await screen.findByRole("link", { name: "Cart status unavailable" })).toBeTruthy();
    expect(document.querySelector(".cart-status__count")).toBeNull();
  });

  it("links compact height to the final sticky approach without threshold hysteresis", () => {
    render(<SiteHeaderClient />);
    const header = document.querySelector(".site-header");
    expect(header?.getAttribute("data-compact")).toBe("false");
    expect((header as HTMLElement).style.getPropertyValue("--sticky-approach")).toBe("32px");
    expect(document.querySelector(".site-header-sentinel")).toBeNull();

    act(() => {
      window.scrollY = 274;
      fireEvent.scroll(window);
    });
    expect(header?.getAttribute("data-compact")).toBe("false");
    expect((header as HTMLElement).style.getPropertyValue("--sticky-approach")).toBe("16px");

    act(() => {
      window.scrollY = 290;
      fireEvent.scroll(window);
    });
    expect(header?.getAttribute("data-compact")).toBe("true");
    expect((header as HTMLElement).style.getPropertyValue("--sticky-approach")).toBe("0px");

    act(() => {
      window.scrollY = 285;
      fireEvent.scroll(window);
    });
    expect(header?.getAttribute("data-compact")).toBe("false");
    expect((header as HTMLElement).style.getPropertyValue("--sticky-approach")).toBe("5px");
  });
});

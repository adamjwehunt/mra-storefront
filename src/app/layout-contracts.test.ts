import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

function rule(selector: string) {
  // Strip comments here (not from the shared `css`, which other contracts scan
  // for documented decisions) so a doc comment before a rule is not captured
  // into the selector by this simple block matcher.
  const blocks = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{([^}]*)\}/g)];
  const match = blocks.find((candidate) => candidate[1].trim() === selector)
    ?? blocks.find((candidate) => candidate[1].split(",").some((part) => part.trim() === selector));
  expect(match, `Missing CSS layout contract for ${selector}`).not.toBeUndefined();
  return match?.[2] ?? "";
}

describe("CLS-sensitive layout contracts", () => {
  it("reserves category navigation height in loaded and loading states", () => {
    expect(rule(".shop-categories")).toContain("min-height: 2.75rem");
    expect(rule(".shop-categories")).toContain("position: sticky");
    expect(rule(".shop-categories")).toContain("top: calc(3rem + env(safe-area-inset-top, 0px))");
    expect(rule(".shop-categories")).toContain("z-index: 25");
    expect(rule(".shop-categories")).toContain("background: var(--paper)");
    expect(rule(".shop-categories--loading")).toContain("min-height: 2.75rem");
    expect(read("src/app/shop/(browse)/loading.tsx")).toContain("<ShopCategoryNavigation categories={merchandiseCategories} />");
    expect(rule(".shop-categories a")).toContain("min-width: 2.75rem");
    expect(rule(".shop-categories a")).toContain("min-height: 2.75rem");
    expect(rule(".shop-categories a")).toContain("gap: .2rem");
    expect(css).toMatch(/@media \(max-width: 700px\) \{\s*\.shop-categories \{ flex-wrap: nowrap; gap: 0; margin-bottom: \.25rem; \}\s*\.shop-categories a \{ flex: 1 1 0; min-width: 0; padding-inline: \.125rem; font-size: \.76rem; white-space: nowrap; \}\s*\}/);
    expect(read("src/app/[category]/loading.tsx")).toContain("<ShopCategoryNavigation categories={merchandiseCategories} />");
  });

  it("uses the same reserved square for product cards and their skeletons", () => {
    expect(rule(".product-tile__image")).toContain("aspect-ratio: 1");
    expect(read("src/components/product-grid.tsx")).toContain('className="product-tile__image"');
    expect(rule(".product-tile__caption")).toContain("min-height: 4.8rem");
    expect(rule(".product-tile__caption span")).toContain("width: 100%");
    expect(rule(".product-tile__caption span")).toContain("text-align: center");
    expect(read("src/app/shop/(browse)/loading.tsx")).toContain("PageLoading");
  });

  it("keeps product gallery and gallery loading geometry aligned", () => {
    expect(rule(".product-image-gallery__main")).toContain("aspect-ratio: 10 / 13");
    expect(rule(".detail-page")).toContain("width: min(960px, calc(100vw - 2.5rem))");
    expect(rule(".product-detail")).toContain("minmax(0, 1.085fr) minmax(250px, 1fr)");
    expect(read("src/components/product-image-gallery.tsx")).toContain('(max-width: 1100px) 55vw, 466px');
    expect(rule(".product-image-gallery")).toContain("touch-action: pan-y");
    expect(rule(".product-image-gallery__arrow")).toContain("width: 2.75rem");
    expect(rule(".product-image-gallery__arrow")).toContain("height: 2.75rem");
    expect(rule(".product-image-gallery__dots button")).toContain("width: 2.75rem");
    expect(rule(".product-image-gallery__dots button")).toContain("height: 2.75rem");
  });

  it("keeps the cart in a height-reserved sticky navigation without hydration reflow", () => {
    expect(rule(".site-masthead")).toContain("width: calc(var(--viewport) - 2.5rem)");
    expect(rule(".site-masthead")).toContain("min-height: 214px");
    expect(rule(".wordmark--masthead")).toContain("min(666px, 58vw)");
    // Explicit container aspect-ratio reserves the wordmark height before the
    // banner image lays out, so a slow decode cannot reflow the masthead.
    expect(rule(".wordmark--masthead")).toContain("aspect-ratio: 4 / 1");
    expect(rule(".site-header")).toContain("position: sticky");
    expect(rule(".site-header")).toContain("safe-area-inset-top");
    expect(rule(".site-header")).not.toContain("container-name");
    expect(rule(".site-header")).not.toContain("container-type");
    expect(rule(".site-header")).toContain("min-height: calc(5rem + env(safe-area-inset-top, 0px))");
    expect(rule(".site-header")).toContain("pointer-events: none");
    expect(rule(".site-header__surface")).toContain("pointer-events: auto");
    expect(rule(".site-header")).toContain("--sticky-transition-distance: 32px");
    expect(rule(".desktop-nav")).toContain("var(--sticky-approach)");
    expect(css).not.toContain("@container site-header scroll-state(stuck: top)");
    expect(rule(".desktop-nav > a")).toContain("min-height: clamp(2.75rem");
    expect(rule(".cart-status")).toContain("min-height: clamp(2.75rem");
    expect(rule(".cart-status:not(.cart-status--back)")).toContain("width: 5.875rem");
    expect(rule(".cart-status:not(.cart-status--back)")).toContain("flex: 0 0 5.875rem");
    expect(rule(".cart-status__count")).toContain("min-width: 1.35rem");
    expect(rule(".cart-status__count")).toContain("background: var(--paper)");
    expect(rule(".cart-status__count")).not.toContain("position: absolute");
    expect(rule(".cart-status:not(.cart-status--back).cart-status--has-count")).toContain("width: auto");
    expect(css).not.toContain('.site-header[data-compact="true"] .desktop-nav > a');
    expect(css).not.toContain('.site-header[data-compact="true"] .desktop-nav { gap:');
    expect(css).not.toContain('.site-header[data-compact="true"] .desktop-nav { font-size:');
    expect(css).toMatch(/@media \(max-width: 700px\) \{\s*\.desktop-nav \{ gap: 0; \}\s*\.desktop-nav > a:not\(\.cart-status\) \{ flex: 1 1 0; justify-content: center; min-width: 0; \}\s*\}/);
    expect(css).toContain("@media (hover: hover) and (pointer: fine) { .cart-status:hover");
    expect(css).toContain(".cart-status:active { background: var(--accent)");
    expect(css).not.toContain('.cart-status[aria-current="page"]');
    // The back control reserves the SAME flex slot as the count control
    // (`--cart-slot`) so switching cart<->back never moves the other nav items.
    // The slot itself is transparent and padding-free; the visible circle is an
    // inner disc pinned to `--cart-control-size` with `aspect-ratio` guarding it.
    const back = rule(".cart-status.cart-status--back");
    expect(back).toContain("flex: 0 0 var(--cart-slot)");
    expect(back).toContain("width: var(--cart-slot)");
    expect(back).toContain("min-width: var(--cart-slot)");
    expect(back).toContain("background: transparent");
    expect(back).toContain("padding: 0");
    expect(back).toContain("justify-content: flex-end");
    const disc = rule(".cart-status--back .cart-status__disc");
    expect(disc).toContain("width: var(--cart-control-size)");
    expect(disc).toContain("height: var(--cart-control-size)");
    expect(disc).toContain("min-width: var(--cart-control-size)");
    expect(disc).toContain("aspect-ratio: 1");
    expect(disc).toContain("border-radius: 999px");
    expect(disc).not.toContain("50%");
    // The tokens resolve to the row target/slot at each breakpoint: the circle
    // stays a 44px touch target and the slot mirrors the count control's width.
    expect(rule(".cart-status")).toContain("--cart-control-size: 3rem");
    expect(rule(".cart-status")).toContain("--cart-slot: 5.875rem");
    expect(css).toMatch(/@media \(max-width: 900px\) \{[\s\S]*?\.cart-status \{ --cart-control-size: 2\.75rem; --cart-slot: 4\.8rem;/);
    expect(css).toMatch(/@media \(max-width: 400px\) \{[\s\S]*?\.cart-status \{ --cart-slot: 3\.5rem;/);
    // The count state keeps its own fixed basis and never borrows back geometry.
    expect(rule(".cart-status:not(.cart-status--back)")).not.toContain("--cart-control-size");
    expect(css).toContain("-webkit-tap-highlight-color: transparent");
    expect(css).not.toContain(".cart-status { position: fixed");
    expect(rule(".cart-page")).toContain("width: min(960px, calc(100vw - 2.5rem))");
    expect(read("src/app/cart/loading.tsx")).toContain("PageLoading");
    expect(rule(".cart-line__image")).toContain("aspect-ratio: 1");
    const headerSource = read("src/components/site-header-client.tsx");
    expect(headerSource).not.toContain("IntersectionObserver");
    expect(headerSource).toContain("useLayoutEffect");
    expect(headerSource).toContain('addEventListener("scroll", syncCompactState, { passive: true })');
    expect(headerSource).not.toContain("STICKY_EXIT_HYSTERESIS_PX");
    expect(headerSource).toContain('"--sticky-approach"');
    // Compact flag mirrored onto <html> so the sticky category bar can react in CSS.
    expect(headerSource).toContain("document.documentElement.dataset.navCompact");
    expect(headerSource).toContain('<span className="cart-status__disc">');
  });

  it("keeps the two sticky bars seamless and drops a compact-only shadow", () => {
    // The mobile nav's top pad follows the sticky approach so the cart control
    // stops overflowing the compact 48px row (approach reaches 0 when stuck).
    expect(css).toMatch(/@media \(max-width: 900px\) \{[\s\S]*?\.desktop-nav \{ gap: [^;]+; padding: var\(--sticky-approach\) 0 0;/);
    // The shell-width category bar reads as a full-bleed band: its seam filler
    // and shadow live on a full-bleed pseudo-element (viewport-wide via
    // calc(50% - 50vw)) that paints above the element's own paper background and
    // fills the side gutters, so they never expose content behind the bar.
    const before = rule(".shop-categories::before");
    expect(before).toContain("left: calc(50% - 50vw)");
    expect(before).toContain("right: calc(50% - 50vw)");
    expect(before).toContain("top: 0");
    expect(before).toContain("bottom: 0");
    expect(before).toContain("background: var(--paper)");
    expect(before).toContain("transition: box-shadow");
    // While compact the pseudo-element extends upward to seal the transient seam
    // and casts the faint shadow; it does neither at the top of the page.
    expect(css).toContain('html[data-nav-compact="true"] .shop-categories::before { top: -5rem; box-shadow:');
    // On non-shop routes the full-bleed primary nav surface carries the shadow.
    expect(css).toContain('html[data-nav-compact="true"]:not(:has(.shop-categories)) .site-header__surface { box-shadow:');
    expect(css).toContain(".site-header__surface { transition: box-shadow");
  });

  it("keeps the footer content-driven instead of reserving a fixed block", () => {
    expect(rule(".site-footer")).toContain("margin-top: 1rem");
    expect(rule(".site-footer__inner")).toContain("padding-block: .125rem");
  });

  it("reserves artwork proportions for homepage/work grids", () => {
    expect(rule(".portfolio-grid--gallery")).toContain("gap: .625rem");
    expect(rule(".art-tile__image")).toContain("aspect-ratio: 4 / 5");
    expect(rule(".art-tile--square .art-tile__image")).toContain("aspect-ratio: 1");
    expect(rule(".art-tile--landscape .art-tile__image")).toContain("aspect-ratio: 3 / 2");
    expect(rule(".art-tile__overlay")).toContain("background: rgb(0 0 0 / 58%)");
    expect(rule(".art-tile:hover .art-tile__overlay")).toContain("opacity: 1");
  });
});

describe("global accessibility motion and focus contracts", () => {
  it("preserves visible keyboard focus", () => {
    expect(rule(":focus-visible")).toContain("outline: 2px solid var(--accent)");
    expect(rule(":focus-visible")).toContain("outline-offset: 3px");
  });

  it("keeps animations on regardless of reduced-motion (artist preference)", () => {
    expect(css).not.toContain("@media (prefers-reduced-motion");
    expect(css).toContain("Reduced-motion suppression intentionally removed");
    expect(rule(".desktop-nav")).not.toContain("transition");
  });
});

describe("mobile category bar hide-on-scroll", () => {
  it("uses transform-only transitions, reveals on focus-within, and is gated to mobile", () => {
    expect(css).toMatch(/@media \(max-width: 700px\) \{[^@]*\.shop-categories \{ transition: transform 200ms ease; \}/);
    expect(css).toContain('.shop-categories[data-hidden="true"]:not(:focus-within) { transform: translateY(-100%); }');
    expect(rule(".shop-categories")).toContain("position: sticky");
  });
});

describe("category intro placement", () => {
  it("renders the intro synchronously below the category bar in both the page and its loading fallback", () => {
    const page = read("src/app/[category]/page.tsx");
    expect(page.indexOf("<ShopCategoryNavigation")).toBeLessThan(page.indexOf("<CategoryIntro"));
    expect(page.indexOf("<CategoryIntro")).toBeLessThan(page.indexOf("<InfiniteProductGrid"));
    const loading = read("src/app/[category]/loading.tsx");
    expect(loading.indexOf("<ShopCategoryNavigation")).toBeLessThan(loading.indexOf("<CategoryIntro"));
    expect(loading.indexOf("<CategoryIntro")).toBeLessThan(loading.indexOf("<PageLoading"));
    expect(rule(".category-intro")).toContain("text-align: center");
    expect(rule(".category-intro")).toContain("margin: var(--space-2) auto");
  });
});

"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { ChevronLeft, ShoppingCart } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CART_STATUS_ENDPOINT, UNAVAILABLE_CART_SUMMARY, UNKNOWN_CART_SUMMARY, type CartHeaderSummary } from "@/lib/cart/header-summary";
import { consumeCartOrigin, markCartOrigin } from "@/lib/client-navigation";
import { subscribeToCartStatus } from "./cart-status-events";

const primaryLinks = [
  { href: "/work", label: "Work" },
  { href: "/shop", label: "Shop" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

const DEFAULT_STICKY_TRANSITION_DISTANCE_PX = 32;

function cartLabel(itemCount: number) {
  return itemCount === 1 ? "1 item" : `${itemCount} items`;
}

function roundedCartTotal(total: string | null) {
  if (!total) return null;
  const match = total.match(/^(\D*)([\d,]+)(?:\.(\d{2}))?(\s*\D*)$/);
  if (!match) return total;
  const amount = Number(`${match[2].replaceAll(",", "")}.${match[3] ?? "00"}`);
  if (!Number.isFinite(amount)) return total;
  return `${match[1]}${Math.round(amount).toLocaleString("en-US")}${match[4]}`;
}

export function SiteHeaderClient({ cart = UNKNOWN_CART_SUMMARY }: { cart?: CartHeaderSummary }) {
  const pathname = usePathname();
  const router = useRouter();
  const [cartStatus, setCartStatus] = useState(cart);
  const [cartBump, setCartBump] = useState(false);
  const masthead = useRef<HTMLElement>(null);
  const stickyHeader = useRef<HTMLDivElement>(null);
  const previousCount = useRef(cart.itemCount);
  useEffect(() => subscribeToCartStatus(setCartStatus), []);
  useLayoutEffect(() => {
    const header = stickyHeader.current;
    if (!header) return;

    let compact = false;
    let stickyThreshold = 0;
    let transitionDistance = DEFAULT_STICKY_TRANSITION_DISTANCE_PX;
    let previousApproach = -1;
    const syncCompactState = () => {
      const approach = Math.min(transitionDistance, Math.max(0, stickyThreshold - window.scrollY));
      if (approach !== previousApproach) {
        previousApproach = approach;
        header.style.setProperty("--sticky-approach", `${approach}px`);
      }
      const nextCompact = window.scrollY >= stickyThreshold;
      if (nextCompact !== compact) {
        compact = nextCompact;
        header.dataset.compact = String(compact);
        // Mirror the compact flag onto the document element so the sticky shop
        // category bar (rendered in page content, not the header) can react to
        // it in pure CSS — driving the seam filler and the sticky drop shadow.
        document.documentElement.dataset.navCompact = String(compact);
      }
    };
    const measureThreshold = () => {
      const mastheadElement = masthead.current;
      stickyThreshold = mastheadElement
        ? mastheadElement.offsetTop + mastheadElement.offsetHeight
        : header.offsetTop;
      const configuredDistance = Number.parseFloat(
        window.getComputedStyle(header).getPropertyValue("--sticky-transition-distance"),
      );
      transitionDistance = Number.isFinite(configuredDistance)
        ? configuredDistance
        : DEFAULT_STICKY_TRANSITION_DISTANCE_PX;
      previousApproach = -1;
      syncCompactState();
    };

    // Scrolling performs no layout reads. It writes one custom property only
    // within the short approach corridor, so compact geometry follows the
    // scroll position instead of snapping on the sticky frame.
    window.addEventListener("scroll", syncCompactState, { passive: true });
    window.addEventListener("resize", measureThreshold, { passive: true });
    const resizeObserver = typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(measureThreshold);
    if (masthead.current) resizeObserver?.observe(masthead.current);
    measureThreshold();

    return () => {
      window.removeEventListener("scroll", syncCompactState);
      window.removeEventListener("resize", measureThreshold);
      resizeObserver?.disconnect();
      delete document.documentElement.dataset.navCompact;
    };
  }, []);
  // The header shell is static, so a returning visitor's cart is unknown until
  // the server reads their HTTP-only cookie. Adopting it silently (updating the
  // bump baseline first) keeps this from animating like a fresh add.
  useEffect(() => {
    let cancelled = false;
    fetch(CART_STATUS_ENDPOINT, { credentials: "same-origin", cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((status: CartHeaderSummary | null) => {
        if (cancelled || !status || typeof status.itemCount !== "number") {
          if (!cancelled) setCartStatus(UNAVAILABLE_CART_SUMMARY);
          return;
        }
        previousCount.current = status.itemCount;
        setCartStatus(status);
      })
      .catch(() => { if (!cancelled) setCartStatus(UNAVAILABLE_CART_SUMMARY); });
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    if (cartStatus.itemCount <= previousCount.current) {
      previousCount.current = cartStatus.itemCount;
      setCartBump(false);
      return;
    }
    previousCount.current = cartStatus.itemCount;
    setCartBump(true);
    const settle = window.setTimeout(() => setCartBump(false), 560);
    return () => window.clearTimeout(settle);
  }, [cartStatus.itemCount]);
  const shopPaths = ["/shop", "/prints", "/stickers", "/pins", "/cards"];
  const current = (href: string) => {
    if (href === "/work") return pathname === "/" || pathname === "/work" || pathname.startsWith("/work/") ? "page" as const : undefined;
    if (href === "/shop") return shopPaths.includes(pathname) || pathname.startsWith("/shop/") || pathname.startsWith("/products/") ? "page" as const : undefined;
    return pathname === href ? "page" as const : undefined;
  };
  const displayedTotal = roundedCartTotal(cartStatus.total);
  const isCartPage = pathname === "/cart";
  const accessibleCartLabel = cartStatus.status === "unknown"
    ? "Cart status loading"
    : cartStatus.status === "unavailable"
      ? "Cart status unavailable"
      : cartStatus.itemCount === 0
        ? "Cart"
        : `Cart, ${cartLabel(cartStatus.itemCount)}${displayedTotal ? `, ${displayedTotal}` : ""}`;
  const closeCart = () => {
    if (consumeCartOrigin()) router.back();
    else router.push("/");
  };

  return (
    <>
      <header ref={masthead} className="site-masthead shell">
        <Link className="wordmark wordmark--masthead" href="/" aria-label="Marisa Rivera Art home">
          {/* The wordmark is capped at min(666px, 58vw), NOT full-bleed — so
              `sizes` must describe that, or the browser preloads a 2400w source
              for a ~666px slot (measured waste). Desktop caps at 666px; below
              900px it fills the padded viewport. */}
          <Image src="/images/brand/marisa-rivera-art-banner.png" alt="Marisa Rivera Art" width={3360} height={840} sizes="(max-width: 900px) calc(100vw - 2.5rem), 666px" priority />
        </Link>
      </header>

      <div ref={stickyHeader} className="site-header" data-compact="false">
        <div className="site-header__surface">
          <div className="site-navigation shell">
            <nav className="desktop-nav" aria-label="Primary navigation">
              {primaryLinks.map((link) => <Link key={link.href} href={link.href} aria-current={current(link.href)}>{link.label}</Link>)}
              {isCartPage
                ? <button type="button" className="cart-status cart-status--back" aria-label="Close shop" onClick={closeCart}>
                    <span className="cart-status__disc"><ChevronLeft size={20} aria-hidden="true" /></span>
                  </button>
                : <Link className={`cart-status${cartStatus.itemCount > 0 ? " cart-status--has-count" : ""}`} href="/cart" aria-label={accessibleCartLabel} data-bump={cartBump} onClick={markCartOrigin}>
                    <ShoppingCart size={18} aria-hidden="true" />
                    <span className="cart-status__label">Cart</span>
                    {cartStatus.itemCount > 0 && <span className="cart-status__count" aria-hidden="true">{cartStatus.itemCount}</span>}
                  </Link>}
              <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{accessibleCartLabel}</span>
            </nav>
          </div>
        </div>
      </div>
    </>
  );
}

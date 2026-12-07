"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { MerchandiseCategory } from "@/lib/catalog";
import { ScrollTopLink, useScrollTopAfterNavigation } from "./scroll-top-link";
import { computeBarScroll, initialBarScrollState } from "./shop-category-scroll";

const MOBILE_QUERY = "(max-width: 700px)";

/** On mobile, hides the sticky bar while scrolling down and shows it again on a deliberate scroll up (CSS gates the transform to mobile). */
function useHideOnScroll(resetKey: string) {
  const [flag, setFlag] = useState({ key: resetKey, hidden: false });

  useEffect(() => {
    const mobile = window.matchMedia?.(MOBILE_QUERY);
    let state = initialBarScrollState(window.scrollY);
    let frame = 0;
    const update = () => {
      frame = 0;
      if (!mobile?.matches) {
        state = initialBarScrollState(window.scrollY);
        setFlag((prev) => (prev.hidden ? { key: resetKey, hidden: false } : prev));
        return;
      }
      state = computeBarScroll(state, window.scrollY);
      const hidden = state.hidden;
      setFlag((prev) => (prev.key === resetKey && prev.hidden === hidden ? prev : { key: resetKey, hidden }));
    };
    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [resetKey]);

  // A stale flag from a previous route never applies: the bar always starts shown on a new route.
  return flag.key === resetKey && flag.hidden;
}

export function ShopCategoryNavigation({ categories, activeCategory }: { categories: MerchandiseCategory[]; activeCategory?: string }) {
  const pathname = usePathname();
  const hidden = useHideOnScroll(pathname);
  useScrollTopAfterNavigation();
  const pathnameCategory = categories.find((category) => pathname === `/${category.handle}`)?.handle;
  const selectedCategory = pathnameCategory ?? activeCategory;

  return <nav className="shop-categories" aria-label="Browse shop categories" data-hidden={hidden ? "true" : undefined}>
    <ScrollTopLink href="/shop" aria-current={!selectedCategory && pathname === "/shop" ? "page" : undefined}>All</ScrollTopLink>
    {categories.map((category) => <ScrollTopLink key={category.handle} href={`/${category.handle}`} aria-current={selectedCategory === category.handle ? "page" : undefined}>{category.title}</ScrollTopLink>)}
  </nav>;
}

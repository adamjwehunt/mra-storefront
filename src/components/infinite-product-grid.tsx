"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CatalogProduct } from "@/lib/catalog";
import { LoadingDots } from "./loading-dots";
import { ProductGrid } from "./product-grid";

type InfiniteProductGridProps = {
  initialProducts: CatalogProduct[];
  initialPage: number;
  totalPages: number;
  /** Extra query parameters forwarded to /api/shop-products (tag, category, type). */
  query?: Record<string, string>;
};

export function InfiniteProductGrid({ initialProducts, initialPage, totalPages, query = {} }: InfiniteProductGridProps) {
  const [products, setProducts] = useState(initialProducts);
  const [nextPage, setNextPage] = useState(initialPage + 1);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const hasMore = nextPage <= totalPages && !failed;
  // Serialize query so the effect only re-subscribes when the filter changes.
  const queryKey = JSON.stringify(query);

  const loadMore = useCallback(async () => {
    // A ref guards against the observer and the button firing the same page.
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setFailed(false);
    try {
      const params = new URLSearchParams({ ...JSON.parse(queryKey), page: String(nextPage) });
      const response = await fetch(`/api/shop-products?${params}`);
      if (!response.ok) throw new Error(`shop products request failed: ${response.status}`);
      const payload: { products: CatalogProduct[]; totalPages: number } = await response.json();
      setProducts((current) => {
        const seen = new Set(current.map((product) => product.id));
        return [...current, ...payload.products.filter((product) => !seen.has(product.id))];
      });
      setNextPage((page) => page + 1);
    } catch {
      // Keep the explicit control on screen so the user can retry, rather than
      // silently dead-ending.
      setFailed(true);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [nextPage, queryKey]);

  useEffect(() => {
    if (!hasMore || loading || !sentinel.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        void loadMore();
      }
    }, { rootMargin: "600px 0px" });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [hasMore, loading, loadMore]);

  return (
    <>
      <ProductGrid products={products} />

      {/* Announce the running total so screen-reader users know more products
          arrived — the scroll-triggered append is otherwise silent. */}
      <p className="sr-only" role="status" aria-live="polite">
        {loading ? "Loading more products." : `Showing ${products.length} product${products.length === 1 ? "" : "s"}.`}
      </p>

      {hasMore && <div ref={sentinel} aria-hidden="true" />}

      {/* A real, keyboard-reachable control. Mouse users are served by the
          observer above and rarely reach it; keyboard and assistive-tech users,
          who cannot trigger a scroll observer, use this to page through. */}
      {(hasMore || failed) && (
        <div className="infinite-scroll-loading">
          {loading ? (
            <LoadingDots label="Loading more products" />
          ) : (
            <button type="button" className="load-more" onClick={() => void loadMore()}>
              {failed ? "Couldn’t load more — try again" : "Load more products"}
            </button>
          )}
        </div>
      )}
    </>
  );
}

import { ScrollTopLink } from "./scroll-top-link";
import { paginationLinks } from "@/lib/seo-pagination";

/**
 * Server-rendered Previous / Next links. Infinite scroll serves visitors with
 * JavaScript; these plain links make every page of the catalog reachable for
 * crawlers and for anyone without scripts.
 */
export function ShopPagination({ basePath, page, totalPages, query }: { basePath: string; page: number; totalPages: number; query?: Record<string, string | undefined> }) {
  if (totalPages <= 1) return null;
  const { prev, next } = paginationLinks({ basePath, page, totalPages, query });
  return (
    <nav className="shop-pagination" aria-label="Shop pages" style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "1.5rem", padding: "1.5rem 0" }}>
      {prev ? <ScrollTopLink className="text-link" rel="prev" href={prev}>Previous page</ScrollTopLink> : <span />}
      <span aria-current="page">Page {page} of {totalPages}</span>
      {next ? <ScrollTopLink className="text-link" rel="next" href={next}>Next page</ScrollTopLink> : <span />}
    </nav>
  );
}

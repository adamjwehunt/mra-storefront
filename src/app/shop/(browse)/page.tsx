import type { Metadata } from "next";
import { ScrollTopLink } from "@/components/scroll-top-link";
import { InfiniteProductGrid } from "@/components/infinite-product-grid";
import { CatalogState } from "@/components/catalog-state";
import { ShopCategoryNavigation } from "@/components/shop-category-navigation";
import { BackToTop } from "@/components/back-to-top";
import { displayProductTitle, filterProductsByTag, getCustomerFacingTags, getSupportedMerchandiseCategories, normalizedKey } from "@/lib/catalog";
import { PRODUCTS_PAGE_SIZE, paginate, parsePageParam } from "@/lib/catalog/paging";
import { ShopPagination } from "@/components/shop-pagination";
import { buildCollectionJsonLd, pageMetadata } from "@/lib/seo";
import { pageHref, pagedTitle } from "@/lib/seo-pagination";
import { jsonLd } from "@/lib/site";
import { gridProduct } from "@/lib/catalog/grid-product";
import { getProductsForRoute } from "@/lib/catalog/products-loader";

// `?tag=` and `?page=` are real, linked, user-facing parameters, so this route
// stays dynamic. `?page=N` server-renders that page of products (24 per page)
// with plain Previous/Next links so crawlers can reach the whole catalog; JS
// visitors continue from that page with infinite scroll.
type ShopSearchParams = Promise<{ tag?: string | string[]; page?: string | string[] }>;

const SHOP_TITLE = "Shop";
const SHOP_DESCRIPTION = "Shop art prints, stickers, pins and cards by Marisa Rivera: spooky-cute cats, ghosts and pumpkins.";

export async function generateMetadata({ searchParams }: { searchParams: ShopSearchParams }): Promise<Metadata> {
  const { tag, page: pageParam } = await searchParams;
  const hasTagFilter = typeof tag === "string" && tag.trim().length > 0;
  const requestedPage = parsePageParam(pageParam);
  let page = 1;
  // Only paged requests need the catalog to learn the real (clamped) page.
  if (requestedPage > 1 && !hasTagFilter) {
    const catalog = await getProductsForRoute();
    page = paginate(catalog.products, requestedPage).page;
  }
  const metadata = pageMetadata({
    title: pagedTitle(SHOP_TITLE, page),
    description: SHOP_DESCRIPTION,
    path: pageHref("/shop", page),
    ...(hasTagFilter ? { robots: { index: false, follow: true } } : {}),
  });
  // Tag filters canonicalize to the plain shop; every other page is self-canonical.
  return hasTagFilter ? { ...metadata, alternates: { canonical: "/shop" } } : metadata;
}

export default async function ShopPage({ searchParams }: { searchParams: ShopSearchParams }) {
  const catalog = await getProductsForRoute();
  const { tag: tagParam, page: pageParam } = await searchParams;
  const selectedTag = typeof tagParam === "string" ? tagParam.trim() : "";
  const categories = getSupportedMerchandiseCategories(catalog.products);
  const taggedProducts = selectedTag ? filterProductsByTag(catalog.products, selectedTag) : catalog.products;
  const { items: pageProducts, page, totalPages } = paginate(taggedProducts, parsePageParam(pageParam));
  const matchingTag = selectedTag
    ? catalog.products.flatMap((product) => getCustomerFacingTags(product.tags)).find((tag) => tag.key === normalizedKey(selectedTag))
    : null;

  return (
    <section className="shell page-section shop-page">
      <h1 className="sr-only">Shop Marisa Rivera Art</h1>
      {catalog.status === "ready" && (
        <>
          {categories.length > 0 && (
            <ShopCategoryNavigation categories={categories} />
          )}
          {selectedTag && (
            <div className="active-filter" aria-live="polite">
              <p>{matchingTag ? `Showing products tagged “${matchingTag.label}”` : `No products found for “${selectedTag}”`}</p>
              <ScrollTopLink className="text-link" href="/shop">Clear filter</ScrollTopLink>
            </div>
          )}
          {pageProducts.length > 0 ? <InfiniteProductGrid initialProducts={pageProducts.map(gridProduct)} initialPage={page} totalPages={totalPages} query={selectedTag ? { tag: selectedTag } : {}} /> : <CatalogState kind="empty" title="No matching products." message="No products match this tag." />}
          <ShopPagination basePath="/shop" page={page} totalPages={totalPages} query={{ tag: selectedTag || undefined }} />
          {!selectedTag && pageProducts.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(buildCollectionJsonLd({ name: "Shop", description: SHOP_DESCRIPTION, path: pageHref("/shop", page), startPosition: (page - 1) * PRODUCTS_PAGE_SIZE + 1, products: pageProducts.map((product) => ({ handle: product.handle, title: displayProductTitle(product) })) })) }} />}
        </>
      )}
      {catalog.status !== "ready" && <CatalogState kind={catalog.status} message={catalog.message} />}
      <BackToTop />
    </section>
  );
}

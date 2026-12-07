import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CategoryIntro } from "@/components/category-intro";
import { CatalogState } from "@/components/catalog-state";
import { InfiniteProductGrid } from "@/components/infinite-product-grid";
import { ShopCategoryNavigation } from "@/components/shop-category-navigation";
import { displayProductTitle, getMerchandiseCategory, getProductsForMerchandiseCategory, getSupportedMerchandiseCategories, merchandiseCategories } from "@/lib/catalog";
import { PRODUCTS_PAGE_SIZE, paginate, parsePageParam } from "@/lib/catalog/paging";
import { ShopPagination } from "@/components/shop-pagination";
import { buildCollectionJsonLd, pageMetadata } from "@/lib/seo";
import { pageHref, pagedTitle } from "@/lib/seo-pagination";
import { jsonLd } from "@/lib/site";
import { gridProduct } from "@/lib/catalog/grid-product";
import { getProductsForRoute } from "@/lib/catalog/products-loader";
import { BackToTop } from "@/components/back-to-top";

export function generateStaticParams() {
  return merchandiseCategories.map((category) => ({ category: category.handle }));
}

// The category list is fixed at compile time, so unknown handles can 404 with a
// real status code before the loading shell would otherwise stream a 200.
export const dynamicParams = false;

// Reading `?page=` makes this route render per request (the catalog read itself
// stays cached for five minutes). That is the price of server-rendering every
// page of a category with crawlable Previous/Next links.
type CategorySearchParams = Promise<{ page?: string | string[] }>;

export async function generateMetadata({ params, searchParams }: { params: Promise<{ category: string }>; searchParams: CategorySearchParams }): Promise<Metadata> {
  const category = getMerchandiseCategory((await params).category);
  // An unknown category must respond 404 before anything streams.
  if (!category) notFound();
  const requestedPage = parsePageParam((await searchParams).page);
  let page = 1;
  if (requestedPage > 1) {
    const catalog = await getProductsForRoute();
    page = paginate(getProductsForMerchandiseCategory(catalog.products, category.handle), requestedPage).page;
  }
  return pageMetadata({
    title: pagedTitle(`${category.title} by Marisa Rivera`, page),
    description: category.intro,
    path: pageHref(`/${category.handle}`, page),
  });
}

export default async function MerchandiseCategoryPage({ params, searchParams }: { params: Promise<{ category: string }>; searchParams: CategorySearchParams }) {
  const category = getMerchandiseCategory((await params).category);
  if (!category) notFound();
  const catalog = await getProductsForRoute();
  // A Shopify outage must never be frozen into the ISR cache; mark this render
  // dynamic so it recovers on the next request instead of after the TTL.
  if (catalog.status === "unavailable") await connection();
  const products = getProductsForMerchandiseCategory(catalog.products, category.handle);
  const { items: pageProducts, page, totalPages } = paginate(products, parsePageParam((await searchParams).page));

  return <section className="shell page-section shop-page">
    <h1 className="sr-only">{category.title}</h1>
    {catalog.status === "ready" && <ShopCategoryNavigation categories={getSupportedMerchandiseCategories(catalog.products)} activeCategory={category.handle} />}
    <CategoryIntro handle={category.handle} />
    {catalog.status === "ready" && (pageProducts.length ? <InfiniteProductGrid initialProducts={pageProducts.map(gridProduct)} initialPage={page} totalPages={totalPages} query={{ category: category.handle }} /> : <CatalogState kind="empty" title={`No ${category.title.toLowerCase()} yet.`} message="More pieces will appear here as they become available." />)}
    {catalog.status === "ready" && <ShopPagination basePath={`/${category.handle}`} page={page} totalPages={totalPages} />}
    {catalog.status === "ready" && pageProducts.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(buildCollectionJsonLd({ name: category.title, description: category.intro, path: pageHref(`/${category.handle}`, page), startPosition: (page - 1) * PRODUCTS_PAGE_SIZE + 1, products: pageProducts.map((product) => ({ handle: product.handle, title: displayProductTitle(product) })) })) }} />}
    {catalog.status !== "ready" && <CatalogState kind={catalog.status} message={catalog.message} />}
    <BackToTop />
  </section>;
}

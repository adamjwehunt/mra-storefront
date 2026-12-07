import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CatalogState } from "@/components/catalog-state";
import { InfiniteProductGrid } from "@/components/infinite-product-grid";
import { ShopCategoryNavigation } from "@/components/shop-category-navigation";
import { displayProductTitle, filterProductsByCategory, getSupportedMerchandiseCategories } from "@/lib/catalog";
import { PRODUCTS_PAGE_SIZE, paginate, parsePageParam } from "@/lib/catalog/paging";
import { ShopPagination } from "@/components/shop-pagination";
import { buildCollectionJsonLd, pageMetadata } from "@/lib/seo";
import { pageHref, pagedTitle } from "@/lib/seo-pagination";
import { jsonLd } from "@/lib/site";
import { gridProduct } from "@/lib/catalog/grid-product";
import { getProductsForRoute } from "@/lib/catalog/products-loader";

// Reading `?page=` makes this route render per request (the catalog read itself
// stays cached for five minutes), so every page of a category is server-rendered
// with crawlable Previous/Next links.
type CategorySearchParams = Promise<{ page?: string | string[] }>;

async function getCategoryPage(handle: string) {
  const catalog = await getProductsForRoute();
  return { catalog, result: filterProductsByCategory(catalog.products, handle) };
}

function categoryDescription(title: string, count: number) {
  return `${count} ${count === 1 ? "product" : "products"} in ${title} by Marisa Rivera Art.`;
}

export async function generateMetadata({ params, searchParams }: { params: Promise<{ handle: string }>; searchParams: CategorySearchParams }): Promise<Metadata> {
  const { catalog, result } = await getCategoryPage((await params).handle);
  if (!result) {
    // An unknown category must respond 404 before anything streams.
    if (catalog.status !== "unavailable") notFound();
    return { title: "Shop category", robots: { index: false, follow: false } };
  }
  const { page } = paginate(result.products, parsePageParam((await searchParams).page));
  return pageMetadata({
    title: pagedTitle(result.category.title, page),
    description: categoryDescription(result.category.title, result.category.productCount),
    path: pageHref(`/shop/category/${result.category.handle}`, page),
  });
}

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ handle: string }>; searchParams: CategorySearchParams }) {
  const { catalog, result } = await getCategoryPage((await params).handle);
  if (catalog.status === "unavailable") {
    // Keep an outage out of the ISR cache — recover next request, not next TTL.
    await connection();
    return <section className="shell page-section shop-page"><h1 className="sr-only">Shop category</h1><CatalogState kind="unavailable" message={catalog.message} /></section>;
  }
  if (!result) notFound();
  return (
    <section className="shell page-section shop-page">
      <h1 className="sr-only">{result.category.title}</h1>
      <ShopCategoryNavigation categories={getSupportedMerchandiseCategories(catalog.products)} />
      {result.products.length ? <PagedCategoryProducts products={result.products} handle={result.category.handle} title={result.category.title} requestedPage={parsePageParam((await searchParams).page)} /> : <CatalogState kind="empty" message="No products are currently available in this category." />}
    </section>
  );
}

function PagedCategoryProducts({ products, handle, title, requestedPage }: { products: Parameters<typeof InfiniteProductGrid>[0]["initialProducts"]; handle: string; title: string; requestedPage: number }) {
  const { items, page, totalPages } = paginate(products, requestedPage);
  const basePath = `/shop/category/${handle}`;
  return (
    <>
      <InfiniteProductGrid initialProducts={items.map(gridProduct)} initialPage={page} totalPages={totalPages} query={{ type: handle }} />
      <ShopPagination basePath={basePath} page={page} totalPages={totalPages} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(buildCollectionJsonLd({ name: title, description: categoryDescription(title, products.length), path: pageHref(basePath, page), startPosition: (page - 1) * PRODUCTS_PAGE_SIZE + 1, products: items.map((product) => ({ handle: product.handle, title: displayProductTitle(product) })) })) }} />
    </>
  );
}

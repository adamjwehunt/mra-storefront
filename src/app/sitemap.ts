import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getProductsForRoute } from "@/lib/catalog/products-loader";
import { getCatalogCategories, merchandiseCategories, type CatalogProduct } from "@/lib/catalog";
import { portfolio } from "@/lib/portfolio";
import { absoluteUrl } from "@/lib/site";

// Literal required by Next's segment-config analysis; kept equal to
// PRODUCTS_REVALIDATE_SECONDS by route-cache-policy.test.ts.
export const revalidate = 300;

function validDate(value: string | null | undefined) {
  return Boolean(value) && !Number.isNaN(Date.parse(value as string));
}

export function buildSitemap(products: CatalogProduct[]): MetadataRoute.Sitemap {
  const staticRoutes = ["/", "/work", "/shop", "/about", "/contact"];
  return [
    ...staticRoutes.map((path) => ({ url: absoluteUrl(path), changeFrequency: path === "/" || path === "/shop" ? "weekly" as const : "monthly" as const, priority: path === "/" ? 1 : .7 })),
    ...["shipping", "returns", "privacy", "terms"].map((kind) => ({ url: absoluteUrl(`/policies/${kind}`), changeFrequency: "yearly" as const, priority: .2 })),
    ...merchandiseCategories.map((category) => ({ url: absoluteUrl(`/${category.handle}`), changeFrequency: "weekly" as const, priority: .7 })),
    ...getCatalogCategories(products).map((category) => ({ url: absoluteUrl(`/shop/category/${category.handle}`), changeFrequency: "weekly" as const, priority: .6 })),
    ...portfolio.map((artwork) => ({ url: absoluteUrl(`/work/${artwork.slug}`), changeFrequency: "monthly" as const, priority: .6 })),
    ...products.map((product) => ({ url: absoluteUrl(`/products/${product.handle}`), ...(validDate(product.updatedAt) ? { lastModified: product.updatedAt as string } : {}), changeFrequency: "weekly" as const, priority: .8 })),
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Never prerender at build time. A build machine's env decides the catalog
  // source, and a build that fell back to the local fixture catalog once
  // shipped a sitemap of fake products. Rendering per request still reads the
  // KV-cached catalog, so this costs one cheap render per sitemap fetch.
  await connection();
  const result = await getProductsForRoute();
  return buildSitemap(result.status === "ready" ? result.products : []);
}

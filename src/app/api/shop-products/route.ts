import { NextResponse, type NextRequest } from "next/server";
import { gridProduct } from "@/lib/catalog/grid-product";
import { filterProductsByCategory, filterProductsByTag, getProductsForMerchandiseCategory } from "@/lib/catalog";
import { paginate, parsePageParam } from "@/lib/catalog/paging";
import { getProductsForRoute } from "@/lib/catalog/products-loader";

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const catalog = await getProductsForRoute();
  if (catalog.status === "unavailable") {
    return NextResponse.json({ error: "catalog unavailable" }, { status: 503 });
  }

  let products = catalog.products;
  const tag = params.get("tag")?.trim();
  const category = params.get("category")?.trim();
  const type = params.get("type")?.trim();
  if (tag) products = filterProductsByTag(products, tag);
  if (category) products = getProductsForMerchandiseCategory(products, category);
  if (type) products = filterProductsByCategory(products, type)?.products ?? [];

  const { items, page, totalPages } = paginate(products, parsePageParam(params.get("page") ?? undefined));
  return NextResponse.json(
    { products: items.map(gridProduct), page, totalPages },
    { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=240" } },
  );
}

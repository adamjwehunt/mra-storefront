import { PageLoading } from "@/components/loading-dots";
import { ShopCategoryNavigation } from "@/components/shop-category-navigation";
import { merchandiseCategories } from "@/lib/catalog";

export default function ShopLoading() {
  return <section className="shell page-section shop-page" aria-live="polite"><ShopCategoryNavigation categories={merchandiseCategories} /><PageLoading label="Loading shop items" /></section>;
}

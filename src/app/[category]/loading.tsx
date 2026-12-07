import { CategoryIntro } from "@/components/category-intro";
import { PageLoading } from "@/components/loading-dots";
import { ShopCategoryNavigation } from "@/components/shop-category-navigation";
import { merchandiseCategories } from "@/lib/catalog";

export default function CategoryLoading() {
  return <section className="shell page-section shop-page" aria-live="polite"><ShopCategoryNavigation categories={merchandiseCategories} /><CategoryIntro /><PageLoading label="Loading shop items" /></section>;
}

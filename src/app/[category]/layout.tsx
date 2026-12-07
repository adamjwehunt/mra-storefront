import { notFound } from "next/navigation";
import { getMerchandiseCategory } from "@/lib/catalog";

// The category list is fixed at compile time. Checking it in the layout (which
// renders before the page streams) keeps unknown single-segment paths such as
// /zzzz on a real 404 status now that the page itself renders per request.
export default async function MerchandiseCategoryLayout({ children, params }: { children: React.ReactNode; params: Promise<{ category: string }> }) {
  if (!getMerchandiseCategory((await params).category)) notFound();
  return children;
}

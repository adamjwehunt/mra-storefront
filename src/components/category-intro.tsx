"use client";

import { useParams } from "next/navigation";
import { getMerchandiseCategory } from "@/lib/catalog";

/**
 * Static category description. Used by both the category page and its loading
 * fallback (which has no params prop, so it reads the route param) so the text
 * is in the very first streamed HTML in its final position and never shifts the
 * product grid when the real page replaces the fallback.
 */
export function CategoryIntro({ handle }: { handle?: string }) {
  const params = useParams<{ category?: string }>();
  const category = getMerchandiseCategory(handle ?? params?.category ?? "");
  if (!category) return null;
  return <p className="category-intro">{category.intro}</p>;
}

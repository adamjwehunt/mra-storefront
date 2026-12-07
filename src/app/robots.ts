import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";
import { isNoindexDeployment } from "@/lib/deploy-visibility";

// SITE_NOINDEX is a per-Worker runtime var, and one build is deployed to both
// the preview and production Workers. Prerendering robots.txt would freeze the
// build machine's value into both, so this stays request-time.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  if (isNoindexDeployment()) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/cart", "/dev/"] }, sitemap: absoluteUrl("/sitemap.xml") };
}

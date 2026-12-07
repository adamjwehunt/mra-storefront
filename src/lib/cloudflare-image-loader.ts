// Cloudflare Image Transformations loader for locally hosted APPROVED artwork.
//
// Design constraints:
// - Only rewrites public approved derivatives under /images/portfolio/approved/.
//   Private originals are never referenced and never transformed.
// - Uses the pre-Worker `/cdn-cgi/image/` path so transformation happens at the
//   Cloudflare edge before the Worker runs — no Worker recursion.
// - The transform source is always the 1200w derivative; Cloudflare produces the
//   responsive widths and modern formats (format=auto → AVIF/WebP) from it.
// - Shopify CDN photography is left on Shopify's own CDN (adds Shopify's native
//   `width` param for responsive delivery; no proxying through Cloudflare).
// - Gated by NEXT_PUBLIC_CF_IMAGE_TRANSFORMS so it is inert until the custom
//   domain has Image Transformations enabled. When off, sources pass through
//   unchanged and images are served directly by the Workers Assets binding.

const APPROVED_PREFIX = "/images/portfolio/approved/";
const DERIVATIVE_SUFFIX = /-(\d+)w\.webp$/;
const DEFAULT_SOURCE_WIDTH = 1200;

type LoaderArgs = { src: string; width: number; quality?: number };

/** Rewrites an approved derivative path to its 1200w source variant. */
export function approvedSourceDerivative(src: string): string {
  return src.replace(DERIVATIVE_SUFFIX, `-${DEFAULT_SOURCE_WIDTH}w.webp`);
}

/** Pure URL builder so the behavior can be unit-tested without next/image. */
export function buildImageUrl({ src, width, quality = 75 }: LoaderArgs, enabled: boolean): string {
  // Never double-wrap an already-transformed URL (recursion guard).
  if (src.startsWith("/cdn-cgi/image/")) return src;

  if (src.startsWith(APPROVED_PREFIX)) {
    if (!enabled) return src; // Workers Assets serves the derivative directly.
    const source = approvedSourceDerivative(src);
    const options = [`width=${width}`, `quality=${quality}`, "format=auto", "fit=scale-down"].join(",");
    return `/cdn-cgi/image/${options}${source}`;
  }

  // Shopify CDN photography: keep it on Shopify's CDN, add responsive width.
  if (/^https?:\/\/cdn\.shopify\.com\//.test(src)) {
    const url = new URL(src);
    url.searchParams.set("width", String(width));
    return url.toString();
  }

  return src;
}

const TRANSFORMS_ENABLED = process.env.NEXT_PUBLIC_CF_IMAGE_TRANSFORMS === "true";

/** next/image custom loader entry point. */
export default function cloudflareImageLoader(args: LoaderArgs): string {
  return buildImageUrl(args, TRANSFORMS_ENABLED);
}

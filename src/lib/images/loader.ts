import { LOCAL_DERIVATIVES } from "./local-derivatives";

/**
 * Next image loader for Cloudflare Workers.
 *
 * `/_next/image` does not resize on this deployment — it returns the source
 * bytes unchanged at every requested width (measured: the 1,004,919 byte
 * masthead PNG came back identical at w=640 and w=3840, and Shopify originals
 * were served whole at ~1 MB each). With the default loader, `sizes` and
 * `srcset` were decorative.
 *
 * So resizing has to happen somewhere that actually resizes:
 *
 * - **Shopify CDN** does it for free via `?width=`, and content-negotiates WebP
 *   from the browser's Accept header. Measured on a 1,001,831 byte original:
 *   66 KB at width=400, 95 KB as WebP at width=600.
 * - **Local images** cannot be resized at request time, so the widths are
 *   pre-generated (`pnpm images:build-derivatives`) and picked from a manifest.
 *
 * Anything unrecognised is returned untouched: worst case is today's behaviour,
 * never a broken image.
 */
export const SHOPIFY_CDN_HOST = "cdn.shopify.com";

type ImageLoaderArgs = { src: string; width: number; quality?: number };

export function resolveImageUrl({ src, width }: ImageLoaderArgs): string {
  if (isShopifyCdnUrl(src)) return shopifyCdnUrl(src, width);

  const derivative = localDerivativeUrl(src, width);
  return derivative ?? src;
}

export function isShopifyCdnUrl(src: string) {
  if (!src.startsWith("https://")) return false;
  try {
    return new URL(src).hostname === SHOPIFY_CDN_HOST;
  } catch {
    return false;
  }
}

/** Ask Shopify's CDN for the rendered width instead of the full original. */
export function shopifyCdnUrl(src: string, width: number) {
  const url = new URL(src);
  // `width` is Shopify's own resize parameter; `v` (the media version) must be
  // preserved or the CDN serves a redirect.
  url.searchParams.set("width", String(Math.round(width)));
  return url.toString();
}

/**
 * Smallest pre-generated width that still covers the requested one, so an image
 * is never upscaled. Falls back to the largest available when the request
 * exceeds every derivative.
 */
export function localDerivativeUrl(src: string, width: number) {
  const variants = LOCAL_DERIVATIVES[src];
  if (!variants?.length) return null;

  const chosen = variants.find((candidate) => candidate.width >= width) ?? variants[variants.length - 1];
  return chosen.url;
}

export default function imageLoader(args: ImageLoaderArgs): string {
  return resolveImageUrl(args);
}

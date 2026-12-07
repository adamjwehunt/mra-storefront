/**
 * Duplicate per-size listings that were archived in Shopify when each art print
 * became one product with Size and Border options. Old links permanently
 * redirect to the kept product.
 */
export const mergedProductHandles: Readonly<Record<string, string>> = {
  "ghost-abstract-landscape-art-print-signed-matte-5x7": "abstract-landscape-art-print-ghostly-sky-signed-matte-finish-8x10",
  "ghost-abstract-landscape-art-print-signed-matte-finish-5x7": "ghost-abstract-landscape-art-print-haunting-matte-finish-8x10",
  "ghost-hands-landscape-art-print-ethereal-abstract-5x7": "ghost-hands-landscape-art-print-ethereal-abstract-art-8x10",
  "autumn-cat-art-print-poberry-on-falling-oak-leaves": "autumn-cat-art-print-poberry-on-oak-leaves",
  "catphomet-art-print-spooky-cat-lover-gift": "catphomet-art-print-baphomet-cat-self-love-art",
  "charlottes-web-halloween-art-print-cute-spooky-decor": "charlottes-halloween-web-art-print-cute-spooky-decor",
  "chonk-cat-art-print-whimsical-watercolor-paper-wall-decor": "chonk-cat-art-print-matte-watercolor-paper-signed",
  "cozy-cat-art-print-cabin-scene-illustration": "cozy-cat-art-print-whimsical-cabin-scene",
  "cute-jackolantern-art-print-spooky-halloween-decor": "cute-pumpkin-pattern-art-print-spooky-halloween-decor",
  "cute-pumpkin-art-print-spooky-halloween-decor": "spooky-cute-pumpkin-art-print-halloween-decor-8x10",
  "spooky-ghosts-art-print-haunted-house-portrait-on-watercolor-paper": "haunted-house-ghost-art-print-spooky-halloween-decor",
  "spooky-lovers-art-print-skeleton-couple-watercolor-paper": "spooky-skeleton-couple-art-print-romantic-cottagecore-decor",
};

const PRODUCT_PATH = /^\/products\/([^/]+)\/?$/;

/** The kept product path for an archived handle's path, or null when not merged. */
export function mergedProductPath(pathname: string): string | null {
  const match = PRODUCT_PATH.exec(pathname);
  if (!match) return null;
  let handle: string;
  try {
    handle = decodeURIComponent(match[1]).toLowerCase();
  } catch {
    return null;
  }
  const target = Object.hasOwn(mergedProductHandles, handle) ? mergedProductHandles[handle] : undefined;
  return target ? `/products/${target}` : null;
}

import type { CatalogProduct } from "./types";

export type MerchandiseCategory = {
  handle: "prints" | "stickers" | "pins" | "cards";
  title: string;
  /** One or two short sentences shown under the heading and used as the meta description. */
  intro: string;
};

export const merchandiseCategories: MerchandiseCategory[] = [
  { handle: "prints", title: "Prints", intro: "Signed matte art prints of spooky-cute cats, ghosts and pumpkins, in 5×7 and 8×10." },
  { handle: "stickers", title: "Stickers", intro: "Spooky-cute vinyl stickers of cats, ghosts, pumpkins and skeletons, in matte or gloss." },
  { handle: "pins", title: "Pins", intro: "Enamel pins of little spooky friends, from pumpkins and skulls to cozy cats." },
  { handle: "cards", title: "Cards", intro: "Halloween greeting cards and postcards with ghosts, pumpkins and silly geese." },
];

const categoryPatterns: Record<MerchandiseCategory["handle"], RegExp> = {
  prints: /\b(?:art\s+)?prints?\b|\bposter\b/i,
  stickers: /\bstickers?\b|\bdecals?\b|\bvinyl\b/i,
  pins: /\bpins?\b|\benamel\b/i,
  cards: /\bcards?\b|\bpostcards?\b|\bgreeting\b/i,
};

function productText(product: CatalogProduct) {
  return [product.title, product.handle.replace(/[-_]/g, " "), product.productType, ...product.tags, ...product.variants.map((variant) => variant.title)].join(" ");
}

export function getMerchandiseCategory(handle: string) {
  return merchandiseCategories.find((category) => category.handle === handle) ?? null;
}

export function productMatchesMerchandiseCategory(product: CatalogProduct, category: MerchandiseCategory) {
  return categoryPatterns[category.handle].test(productText(product));
}

export function getProductsForMerchandiseCategory(products: CatalogProduct[], handle: string) {
  const category = getMerchandiseCategory(handle);
  return category ? products.filter((product) => productMatchesMerchandiseCategory(product, category)) : [];
}

export function getSupportedMerchandiseCategories(products: CatalogProduct[]) {
  return merchandiseCategories.filter((category) => getProductsForMerchandiseCategory(products, category.handle).length > 0);
}

/** The first merchandise category a product belongs to (checked in category order), or null for sun catchers, dolls, tickets and the like. */
export function getProductMerchandiseCategory(product: CatalogProduct) {
  return merchandiseCategories.find((category) => productMatchesMerchandiseCategory(product, category)) ?? null;
}

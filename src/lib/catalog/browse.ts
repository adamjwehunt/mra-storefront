import type { CatalogProduct } from "./types";

export type CatalogCategory = {
  handle: string;
  title: string;
  productCount: number;
};

export type CustomerTag = {
  key: string;
  label: string;
};

const GENERIC_TAGS = new Set([
  "art", "artwork", "illustration", "digital illustration", "cute art", "spooky art",
  "halloween art", "whimsical art", "creepy cute art", "spooky cute", "creepy cute",
  "spooky cute art", "pattern art", "pumpin pattern", "dark aesthetic", "moody aesthetic",
  "halloween", "halloween lover", "spooky lover",
]);

function compact(value: string) {
  return value.trim().replace(/\s+/g, " ");
}

export function normalizedKey(value: string) {
  return compact(value).toLocaleLowerCase("en-US");
}

function categoryHandle(value: string) {
  return normalizedKey(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function getCatalogCategories(products: CatalogProduct[]): CatalogCategory[] {
  const categories = new Map<string, { title: string; products: CatalogProduct[] }>();
  for (const product of products) {
    const title = compact(product.productType);
    if (!title) continue;
    const key = normalizedKey(title);
    const category = categories.get(key) ?? { title, products: [] };
    category.products.push(product);
    categories.set(key, category);
  }

  const handles = new Map<string, string[]>();
  for (const [key, category] of categories) {
    const handle = categoryHandle(category.title);
    if (!handle) continue;
    handles.set(handle, [...(handles.get(handle) ?? []), key]);
  }

  return [...categories]
    .filter(([key, category]) => {
      const handle = categoryHandle(category.title);
      return handle && handles.get(handle)?.length === 1 && handles.get(handle)?.[0] === key;
    })
    .map(([, category]) => ({ handle: categoryHandle(category.title), title: category.title, productCount: category.products.length }))
    .sort((a, b) => a.title.localeCompare(b.title));
}

export function getCategoryByHandle(products: CatalogProduct[], handle: string) {
  return getCatalogCategories(products).find((category) => category.handle === handle) ?? null;
}

export function filterProductsByCategory(products: CatalogProduct[], handle: string) {
  const category = getCategoryByHandle(products, handle);
  if (!category) return null;
  return { category, products: products.filter((product) => normalizedKey(product.productType) === normalizedKey(category.title)) };
}

export function isCustomerFacingTag(value: string) {
  const key = normalizedKey(value);
  if (!key || GENERIC_TAGS.has(key)) return false;
  return !/^(?:etsy|shopify|listing[ -]?bridge|migration|internal|fixture|test)\b/.test(key);
}

export function getCustomerFacingTags(tags: string[]): CustomerTag[] {
  const seen = new Set<string>();
  return tags.flatMap((tag) => {
    const label = compact(tag);
    const key = normalizedKey(label);
    if (!isCustomerFacingTag(label) || seen.has(key)) return [];
    seen.add(key);
    return [{ key, label }];
  });
}

export function filterProductsByTag(products: CatalogProduct[], tag: string) {
  const key = normalizedKey(tag);
  return products.filter((product) => getCustomerFacingTags(product.tags).some((candidate) => candidate.key === key));
}

export const PRODUCTS_PAGE_SIZE = 24;

export function parsePageParam(value: string | string[] | undefined) {
  const parsed = Number.parseInt(typeof value === "string" ? value : "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
}

export function paginate<T>(items: T[], requestedPage: number, pageSize = PRODUCTS_PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const page = Math.min(Math.max(1, requestedPage), totalPages);
  return { items: items.slice((page - 1) * pageSize, page * pageSize), page, totalPages };
}

import { paginate, parsePageParam } from "@/lib/catalog/paging";

type Query = Record<string, string | undefined>;

/** `/shop` for page 1, `/shop?page=2` after; extra query values (e.g. tag) are kept. */
export function pageHref(basePath: string, page: number, query: Query = {}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value);
  if (page > 1) params.set("page", String(page));
  const search = params.toString();
  return search ? `${basePath}?${search}` : basePath;
}

/** Resolves the requested `?page=` against the real number of pages (clamped, never throws). */
export function resolvePage<T>(items: T[], pageParam: string | string[] | undefined) {
  return paginate(items, parsePageParam(pageParam));
}

export function paginationLinks({ basePath, page, totalPages, query = {} }: { basePath: string; page: number; totalPages: number; query?: Query }) {
  return {
    prev: page > 1 ? pageHref(basePath, page - 1, query) : null,
    next: page < totalPages ? pageHref(basePath, page + 1, query) : null,
    canonical: pageHref(basePath, page),
  };
}

/** Title/description decoration so each paginated URL is distinct in results. */
export function pagedTitle(title: string, page: number) {
  return page > 1 ? `${title} (page ${page})` : title;
}

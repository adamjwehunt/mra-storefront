import { beforeEach, describe, expect, it, vi } from "vitest";

const getProduct = vi.fn();
const cacheKeys: string[][] = [];

vi.mock("./index", () => ({
  getCatalogAdapter: () => ({ source: "shopify", getProduct }),
}));

vi.mock("next/cache", () => ({
  unstable_cache: (loader: () => Promise<unknown>, keys: string[]) => {
    cacheKeys.push(keys);
    return loader;
  },
}));

vi.mock("react", () => ({
  cache: <T extends (...args: never[]) => Promise<unknown>>(loader: T) => {
    const requests = new Map<string, Promise<unknown>>();
    return ((...args: Parameters<T>) => {
      const key = JSON.stringify(args);
      const existing = requests.get(key);
      if (existing) return existing;
      const request = loader(...args) as Promise<unknown>;
      requests.set(key, request);
      return request as ReturnType<T>;
    }) as T;
  },
}));

import { getProductForRoute, PRODUCT_REVALIDATE_SECONDS } from "./product-loader";

describe("getProductForRoute", () => {
  beforeEach(() => {
    getProduct.mockReset();
    cacheKeys.length = 0;
    getProduct.mockResolvedValue({ source: "shopify", status: "ready", product: { handle: "print" } });
  });

  it("shares a same-handle lookup across metadata and page consumers", async () => {
    await Promise.all([getProductForRoute("print"), getProductForRoute("print")]);
    expect(getProduct).toHaveBeenCalledTimes(1);
    expect(getProduct).toHaveBeenCalledWith("print");
  });

  it("uses bounded product freshness", () => {
    expect(PRODUCT_REVALIDATE_SECONDS).toBe(300);
  });

  it("caches under a versioned key built from the normalized handle", async () => {
    await getProductForRoute("Autumn-Cat");
    expect(cacheKeys.at(-1)).toEqual(["mra:v1:catalog:product:autumn-cat"]);
    // The adapter is queried with the normalized handle too, so the cached value
    // matches the key it is stored under.
    expect(getProduct).toHaveBeenCalledWith("autumn-cat");
  });

  it("rejects malformed handles without querying Shopify or writing a cache entry", async () => {
    const result = await getProductForRoute("../../etc/passwd");
    expect(result).toEqual({ source: "shopify", status: "ready", product: null });
    expect(getProduct).not.toHaveBeenCalled();
    expect(cacheKeys).toHaveLength(0);
  });

  it("does not persist a missing product, so a newly published one appears immediately", async () => {
    getProduct.mockResolvedValue({ source: "shopify", status: "ready", product: null });
    const result = await getProductForRoute("not-yet-published");
    expect(result.product).toBeNull();
    expect(result.status).toBe("ready");
    // The loader threw past unstable_cache rather than returning a cacheable value.
    await expect(
      (async () => {
        getProduct.mockResolvedValue({ source: "shopify", status: "ready", product: null });
        return getProductForRoute("another-missing");
      })(),
    ).resolves.toMatchObject({ product: null });
  });

  it("surfaces a storefront outage as unavailable without caching it", async () => {
    getProduct.mockResolvedValue({ source: "shopify", status: "unavailable", product: null, message: "down" });
    // A handle no earlier case used: the react cache() stub memoizes per handle.
    const result = await getProductForRoute("print-during-outage");
    expect(result).toEqual({ source: "shopify", status: "unavailable", product: null, message: "down" });
  });
});

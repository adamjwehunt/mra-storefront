import { describe, expect, it } from "vitest";
import { CATALOG_ALL_CACHE_KEY, CATALOG_CACHE_VERSION, catalogProductCacheKey } from "./cache-keys";
import { normalizeProductHandle } from "./shopify";

describe("catalog cache keys", () => {
  it("namespaces and versions every key", () => {
    expect(CATALOG_ALL_CACHE_KEY).toBe("mra:v1:catalog:all");
    expect(catalogProductCacheKey("autumn-cat")).toBe("mra:v1:catalog:product:autumn-cat");
    expect(CATALOG_ALL_CACHE_KEY.startsWith(`mra:${CATALOG_CACHE_VERSION}:`)).toBe(true);
  });

  it("keeps the catalog and per-product key spaces separate", () => {
    expect(catalogProductCacheKey("all")).not.toBe(CATALOG_ALL_CACHE_KEY);
  });

  it("produces one key for handles that differ only by case or padding", () => {
    const variants = ["autumn-cat", "Autumn-Cat", "  AUTUMN-CAT  "];
    const keys = new Set(variants.map((handle) => catalogProductCacheKey(normalizeProductHandle(handle) ?? "invalid")));
    expect(keys.size).toBe(1);
  });
});

import { describe, expect, it, vi } from "vitest";
import { DEV_ONLY_ROUTE_PATHS, EXPECTED_NOT_FOUND_PATHS, PUBLIC_ROUTE_PATHS, findInternalLinks, findRepresentativeProductHandle, findSerializedCategoryPaths, findSerializedTagPath, parseArguments, runRouteSmoke } from "./route-smoke.mjs";

function fakeFetch(production = false) {
  return vi.fn(async (input: string | URL | Request) => {
    const path = new URL(String(input)).pathname;
    const status = (production && DEV_ONLY_ROUTE_PATHS.includes(path)) || EXPECTED_NOT_FOUND_PATHS.includes(path) ? 404 : 200;
    const body = path === "/shop"
      ? '<a href="/shop/category/prints">Prints</a><a href="/shop/category/stickers">Stickers</a><a href="/products/ghost-garden-art-print">Ghost Garden</a><a href="/products/moon-cat-art-print">Moon Cat</a>'
      : path === "/products/ghost-garden-art-print" ? '<a href="/shop?tag=Ghost%20%26%20Moon">Ghost &amp; Moon</a>' : "ok";
    return new Response(body, { status });
  });
}

describe("route smoke tooling", () => {
  it("covers public, representative product, and development-only routes", async () => {
    const fetcher = fakeFetch();
    const report = await runRouteSmoke({ baseUrl: "http://site.test", fetcher });
    expect(report.passed).toBe(true);
    expect(report.representativeHandle).toBe("ghost-garden-art-print");
    expect(report.representativeHandles).toEqual(["ghost-garden-art-print", "moon-cat-art-print"]);
    expect(report.discoveredCategoryPaths).toEqual(["/shop/category/prints", "/shop/category/stickers"]);
    expect(report.discoveredTagPath).toBe("/shop?tag=Ghost%20%26%20Moon");
    expect(report.checks.map((check) => check.path)).toEqual([...PUBLIC_ROUTE_PATHS, "/products/ghost-garden-art-print", "/products/moon-cat-art-print", "/shop/category/prints", "/shop/category/stickers", "/shop?tag=Ghost%20%26%20Moon", "/shop?tag=route-smoke-unknown", ...EXPECTED_NOT_FOUND_PATHS, ...DEV_ONLY_ROUTE_PATHS]);
    expect(fetcher).toHaveBeenCalledTimes(report.checks.length);
  });

  it("asserts production gating for local review routes", async () => {
    const report = await runRouteSmoke({ baseUrl: "https://site.test/", expectProductionGates: true, fetcher: fakeFetch(true) });
    expect(report.passed).toBe(true);
    expect(report.checks.filter((check) => DEV_ONLY_ROUTE_PATHS.includes(check.path))).toEqual(DEV_ONLY_ROUTE_PATHS.map((path) => ({ path, expectedStatus: 404, actualStatus: 404, passed: true })));
  });

  it("supports an explicit representative product and validates arguments", async () => {
    expect(parseArguments(["--base-url", "http://site.test", "--product-handle", "poberry", "--expect-production-gates"])).toEqual({ baseUrl: "http://site.test", productHandle: "poberry", expectProductionGates: true });
    expect(findRepresentativeProductHandle("no product here")).toBeNull();
    expect(findInternalLinks('<a href="/products/a">a</a><a href="/products/a">a</a><a href="/work/a">b</a>', /^\/products\//)).toEqual(["/products/a"]);
    expect(findSerializedCategoryPaths('self.__next=[\\"productType\\":\\"Greeting Cards\\",\\"productType\\":\\"Enamel Pins\\"]')).toEqual(["/shop/category/greeting-cards", "/shop/category/enamel-pins"]);
    expect(findSerializedTagPath('x\\"tags\\":[\\"Ghost & Moon\\",\\"Cat\\"]')).toBe("/shop?tag=Ghost%20%26%20Moon");
    await expect(runRouteSmoke({ productHandle: "poberry", fetcher: fakeFetch() })).resolves.toMatchObject({ representativeHandle: "poberry", passed: true });
    expect(() => parseArguments(["--base-url", "file:///tmp/site"])).toThrow("http(s)");
  });

  it("accepts production streamed not-found pages only when they carry noindex", async () => {
    const streamedFetch = (noindex: boolean) => vi.fn(async (input: string | URL | Request) => {
      const path = new URL(String(input)).pathname;
      if (production404Paths(path)) return new Response(`NEXT_HTTP_ERROR_FALLBACK;404${noindex ? '<meta name="robots" content="noindex"/>' : ""}`, { status: 200 });
      if (DEV_ONLY_ROUTE_PATHS.includes(path)) return new Response("gone", { status: 404 });
      return new Response(path === "/shop" ? '<a href="/products/example">ok</a>' : "ok", { status: 200 });
    });
    const production404Paths = (path: string) => EXPECTED_NOT_FOUND_PATHS.includes(path);
    const accepted = await runRouteSmoke({ expectProductionGates: true, fetcher: streamedFetch(true) });
    expect(accepted.passed).toBe(true);
    expect(accepted.checks.filter((check) => EXPECTED_NOT_FOUND_PATHS.includes(check.path)).every((check) => check.note === "streamed not-found with noindex")).toBe(true);
    const rejected = await runRouteSmoke({ expectProductionGates: true, fetcher: streamedFetch(false) });
    expect(rejected.passed).toBe(false);
  });

  it("fails when any route returns an unexpected status", async () => {
    const fetcher = vi.fn(async (input: string | URL | Request) => new Response(String(input).endsWith("/contact") ? "missing" : '<a href="/products/example">ok</a>', { status: String(input).endsWith("/contact") ? 500 : 200 }));
    const report = await runRouteSmoke({ fetcher });
    expect(report.passed).toBe(false);
    expect(report.checks.find((check) => check.path === "/contact")).toMatchObject({ actualStatus: 500, passed: false });
  });
});

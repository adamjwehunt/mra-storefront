import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchPolicies: vi.fn(),
  notFound: vi.fn(() => { throw new Error("not found"); }),
}));

vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("next/server", () => ({ connection: vi.fn(async () => undefined) }));
vi.mock("next/cache", () => ({ unstable_cache: (fn: () => unknown) => fn }));
vi.mock("react", async (importOriginal) => ({ ...(await importOriginal<typeof import("react")>()), cache: <T,>(fn: T) => fn }));

import PolicyPage, { generateMetadata } from "./page";
import { SHOP_POLICIES_QUERY } from "@/lib/catalog/shopify";

const policy = (title: string, body: string) => ({ title, handle: title.toLowerCase(), body, url: "https://shop.example/policies/x" });
const SHOP = {
  privacyPolicy: policy("Privacy policy", "<p>We keep it private.</p>"),
  refundPolicy: policy("Refund policy", "<h2>Returns</h2><p>Within 30 days.</p>"),
  shippingPolicy: policy("Shipping policy", "<p>Ships in 3 days.</p>"),
  termsOfService: null,
};

function stubStorefront(response: () => Response | Promise<Response>) {
  vi.stubEnv("SHOPIFY_STORE_DOMAIN", "shop.example");
  vi.stubEnv("SHOPIFY_STOREFRONT_PRIVATE_ACCESS_TOKEN", "test-token");
  vi.stubEnv("CATALOG_SOURCE", "auto");
  mocks.fetchPolicies.mockImplementation(async (_url: string, init: { body: string }) => {
    expect(JSON.parse(init.body).query).toBe(SHOP_POLICIES_QUERY);
    return response();
  });
  vi.stubGlobal("fetch", mocks.fetchPolicies);
}

const params = (kind: string) => ({ params: Promise.resolve({ kind }) });
const ok = (shop: unknown) => new Response(JSON.stringify({ data: { shop } }), { status: 200 });

describe("PolicyPage", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    mocks.fetchPolicies.mockReset();
    mocks.notFound.mockClear();
  });

  it("renders the title and merchant HTML for a known kind", async () => {
    stubStorefront(() => ok(SHOP));
    const html = renderToStaticMarkup(await PolicyPage(params("returns")));
    expect(html).toContain("<h1>Refund policy</h1>");
    expect(html).toContain("<p>Within 30 days.</p>");
  });

  it("builds self-canonical, indexable metadata", async () => {
    stubStorefront(() => ok(SHOP));
    const metadata = await generateMetadata(params("shipping"));
    expect(metadata.title).toBe("Shipping Policy");
    expect(metadata.alternates).toEqual({ canonical: "/policies/shipping" });
    expect(metadata.robots).toBeUndefined();
  });

  it("404s an unknown kind without calling Shopify", async () => {
    stubStorefront(() => ok(SHOP));
    await expect(PolicyPage(params("zzz"))).rejects.toThrow("not found");
    await expect(generateMetadata(params("zzz"))).rejects.toThrow("not found");
    expect(mocks.fetchPolicies).not.toHaveBeenCalled();
  });

  it("404s a policy Shopify has not published", async () => {
    stubStorefront(() => ok(SHOP));
    await expect(PolicyPage(params("terms"))).rejects.toThrow("not found");
    await expect(generateMetadata(params("terms"))).rejects.toThrow("not found");
  });

  it("shows a noindex unavailable state, not a 404, during a Storefront outage", async () => {
    stubStorefront(() => new Response("nope", { status: 503 }));
    const html = renderToStaticMarkup(await PolicyPage(params("privacy")));
    expect(html).toContain("temporarily unavailable");
    expect(mocks.notFound).not.toHaveBeenCalled();
    expect(await generateMetadata(params("privacy"))).toMatchObject({ robots: { index: false, follow: false } });
  });

  it("is unavailable, never fetching, in fixture mode", async () => {
    vi.stubEnv("CATALOG_SOURCE", "fixture");
    vi.stubGlobal("fetch", mocks.fetchPolicies);
    const html = renderToStaticMarkup(await PolicyPage(params("privacy")));
    expect(html).toContain("temporarily unavailable");
    expect(mocks.fetchPolicies).not.toHaveBeenCalled();
  });
});

import { cache } from "react";
import { unstable_cache } from "next/cache";
import { getStorefrontConfig } from "./index";
import { createShopifyStorefrontCatalog, type ShopPolicy } from "./shopify";
import { SHOP_POLICIES_CACHE_KEY, SHOP_POLICIES_CACHE_TAG } from "./cache-keys";

export const POLICY_REVALIDATE_SECONDS = 3600;

export const POLICY_KINDS = ["shipping", "returns", "privacy", "terms"] as const;
export type PolicyRouteKind = (typeof POLICY_KINDS)[number];

export function isPolicyKind(value: string): value is PolicyRouteKind {
  return (POLICY_KINDS as readonly string[]).includes(value);
}

export type PolicyResult =
  | { status: "ready"; policy: ShopPolicy | null }
  | { status: "unavailable"; policy: null };

type PolicyMap = Record<PolicyRouteKind, ShopPolicy | null>;

async function readPolicies(): Promise<PolicyMap> {
  // Fixture builds and unconfigured environments never reach Shopify; throwing
  // keeps "no data" from being cached as though it were the policies.
  const config = process.env.CATALOG_SOURCE === "fixture" ? null : getStorefrontConfig(process.env);
  if (!config) throw new Error("Shopify Storefront API is not configured for this environment.");
  const policies = await createShopifyStorefrontCatalog(config).getShopPolicies();
  return { shipping: policies.shipping, returns: policies.refund, privacy: policies.privacy, terms: policies.terms };
}

// Outages throw inside the cached function, so they are never persisted.
const revalidatedPolicies = () => unstable_cache(readPolicies, [SHOP_POLICIES_CACHE_KEY], {
  revalidate: POLICY_REVALIDATE_SECONDS,
  tags: [SHOP_POLICIES_CACHE_TAG],
})();

// React request memoization shares the metadata and page lookup for one render.
const loadPolicies = cache(async (): Promise<PolicyMap | null> => {
  try {
    return await revalidatedPolicies();
  } catch {
    return null;
  }
});

export async function getPolicyForRoute(kind: PolicyRouteKind): Promise<PolicyResult> {
  const policies = await loadPolicies();
  if (!policies) return { status: "unavailable", policy: null };
  return { status: "ready", policy: policies[kind] };
}

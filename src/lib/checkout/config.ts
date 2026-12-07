import { isNoindexDeployment } from "@/lib/deploy-visibility";
import { siteUrl } from "@/lib/site";

/**
 * Checkout handoff configuration.
 *
 * Checkout is **off**. This module exists so that enabling it later is a
 * reviewed, validated switch rather than a scramble — and so that the "off"
 * state is enforced by code and tests rather than by the absence of code.
 *
 * The flag alone is never sufficient. `checkoutStatus()` requires a complete,
 * self-consistent configuration and refuses on any doubt, because the failure
 * mode of a half-configured checkout is sending a customer somewhere unexpected
 * with their cart.
 */
export const CHECKOUT_ENABLED_VAR = "CHECKOUT_ENABLED";

export type CheckoutStatus = {
  enabled: boolean;
  /** Why checkout is off. Safe to log: contains no URLs and no secrets. */
  problems: string[];
  checkoutHost: string | null;
};

/** Pure: only the exact string "true" enables. Anything else — including "1", "yes", or unset — does not. */
export function checkoutFlagRequested(environment: Record<string, string | undefined>) {
  return environment[CHECKOUT_ENABLED_VAR] === "true";
}

/**
 * The host a checkout URL is allowed to point at. Defaults to the Shopify store
 * domain, since that is where Storefront-issued checkout URLs live.
 */
export function expectedCheckoutHost(environment: Record<string, string | undefined>) {
  const explicit = environment.SHOPIFY_CHECKOUT_HOST?.trim();
  if (explicit) return normalizeHost(explicit);
  const store = environment.SHOPIFY_STORE_DOMAIN?.trim();
  return store ? normalizeHost(store) : null;
}

function normalizeHost(value: string) {
  return value.replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
}

/**
 * The public site URL used for return links. On the Worker, `process.env` is a
 * dynamic object and `NEXT_PUBLIC_*` is only inlined for literal access, so
 * neither variable is guaranteed at runtime. Falls back to the canonical
 * `siteUrl` from `@/lib/site`, which always has a value.
 */
export function resolvePublicSiteUrl(environment: Record<string, string | undefined>): string | null {
  const candidates = [environment.SITE_URL?.trim(), environment.NEXT_PUBLIC_SITE_URL?.trim(), siteUrl.origin];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") return parsed.origin;
    } catch {
      // try the next candidate
    }
  }
  return null;
}

export function checkoutStatus(environment: Record<string, string | undefined> = process.env): CheckoutStatus {
  const checkoutHost = expectedCheckoutHost(environment);
  const problems: string[] = [];

  if (!checkoutFlagRequested(environment)) problems.push(`${CHECKOUT_ENABLED_VAR} is not "true"`);

  // A noindexed deployment is a preview. Real money must never move through one,
  // and this is the check that makes "preview cannot enable it accidentally"
  // true even if the flag is set there by mistake.
  if (isNoindexDeployment(environment)) problems.push("deployment is noindexed (preview); checkout is refused there");

  if (!checkoutHost) problems.push("no checkout host configured (SHOPIFY_CHECKOUT_HOST or SHOPIFY_STORE_DOMAIN)");
  if (!environment.SHOPIFY_STORE_DOMAIN?.trim()) problems.push("SHOPIFY_STORE_DOMAIN is missing");
  if (!resolvePublicSiteUrl(environment)) problems.push("no valid public site URL for return links");

  return { enabled: problems.length === 0, problems, checkoutHost };
}

/**
 * Pure: is this a checkout URL we are willing to send a customer to?
 *
 * Rejects anything that is not HTTPS on the exact expected host. This is what
 * stops a compromised or unexpected Storefront response from turning into an
 * open redirect.
 */
export function isAllowedCheckoutUrl(url: string, checkoutHost: string | null) {
  if (!checkoutHost) return false;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  return parsed.hostname.toLowerCase() === checkoutHost;
}

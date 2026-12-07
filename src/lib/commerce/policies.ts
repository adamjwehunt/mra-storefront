import policyConfig from "@/config/commerce-policies.json";

export type CommercePolicyKind = keyof typeof policyConfig.policies;
export type CommercePolicyLink = { kind: CommercePolicyKind; label: string; url: string };
export type CommercePolicyState = "missing" | "draft" | "approved";
export type CommercePolicyHosting = "undecided" | "site" | "shopify";

const LABELS: Record<CommercePolicyKind, string> = {
  privacy: "Privacy",
  terms: "Terms",
  shipping: "Shipping",
  returns: "Returns",
};

function safePolicyUrl(value: string | null): value is string {
  if (!value) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

type PolicyEntry = { state: CommercePolicyState; published: boolean; url: string | null };
type PolicyManifest = {
  version: number;
  hosting: CommercePolicyHosting;
  policies: Record<CommercePolicyKind, PolicyEntry>;
};

export function validatePolicyManifest(input: unknown): { manifest: PolicyManifest | null; errors: string[] } {
  const errors: string[] = [];
  const candidate = input as Partial<PolicyManifest> | null;
  const hosting = candidate?.hosting;
  if (!["undecided", "site", "shopify"].includes(String(hosting))) {
    errors.push("hosting must be undecided, site, or shopify");
  }
  const policies = candidate?.policies;
  for (const kind of Object.keys(LABELS) as CommercePolicyKind[]) {
    const policy = policies?.[kind];
    if (!policy) {
      errors.push(`${kind} policy is missing`);
      continue;
    }
    if (!["missing", "draft", "approved"].includes(String(policy.state))) {
      errors.push(`${kind} state must be missing, draft, or approved`);
    }
    if (policy.state !== "approved" && (policy.published || policy.url !== null)) {
      errors.push(`${kind} ${policy.state} policy cannot be published or have a URL`);
    }
    if (policy.url !== null && !safePolicyUrl(policy.url)) {
      errors.push(`${kind} configured policy requires a safe URL`);
    }
    if (hosting === "undecided" && policy.published) {
      errors.push(`${kind} cannot be published before hosting is chosen`);
    }
    if (hosting === "site" && policy.url !== null && (!policy.url.startsWith("/") || policy.url.startsWith("//"))) {
      errors.push(`${kind} site-hosted URL must be site-relative`);
    }
    if (hosting === "shopify" && policy.url !== null && !/^https:\/\/[^/]+\/policies\//i.test(policy.url)) {
      errors.push(`${kind} Shopify-hosted URL must be an HTTPS /policies/ URL`);
    }
  }
  return {
    manifest: errors.length === 0 ? candidate as PolicyManifest : null,
    errors,
  };
}

export function policyFooterLinks(manifestInput: unknown = policyConfig): CommercePolicyLink[] {
  const { manifest } = validatePolicyManifest(manifestInput);
  if (!manifest) return [];
  return (Object.entries(manifest.policies) as Array<[CommercePolicyKind, PolicyEntry]>)
    .filter(([, policy]) => policy.state === "approved" && policy.published && safePolicyUrl(policy.url))
    .map(([kind, policy]) => ({ kind, label: LABELS[kind], url: policy.url as string }));
}

#!/usr/bin/env node
// Validates that the wrangler configuration and the deployed environment agree
// about required bindings and secrets, WITHOUT reading any secret value.
//
//   node scripts/cloudflare/check-bindings.mjs            # preview
//   node scripts/cloudflare/check-bindings.mjs --env production
//
// Exit 1 on any problem so it can gate a deploy.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

export const REQUIRED_SECRET = "SHOPIFY_STOREFRONT_PRIVATE_ACCESS_TOKEN";
export const KV_CACHE_BINDING = "NEXT_INC_CACHE_KV";
export const SELF_REFERENCE_BINDING = "WORKER_SELF_REFERENCE";
const TOKEN_LIKE = /^shp(at|ss|ca)_/i;

/**
 * Pure: the cache bindings a Worker must have. Both are required — ISR pages are
 * stored in KV, and the self-reference lets the adapter re-render a stale entry.
 * Environments must not share a KV namespace, or a preview deploy could serve
 * (or overwrite) production's rendered pages.
 */
export function checkCacheBindings(config, environment) {
  const scoped = envConfig(config, environment);
  const problems = [];

  const kv = (scoped.kv_namespaces ?? []).find((entry) => entry.binding === KV_CACHE_BINDING);
  if (!kv?.id) problems.push(`missing KV binding ${KV_CACHE_BINDING} (ISR pages and catalog reads would not persist)`);

  const service = (scoped.services ?? []).find((entry) => entry.binding === SELF_REFERENCE_BINDING);
  if (!service?.service) problems.push(`missing service binding ${SELF_REFERENCE_BINDING} (stale pages would never revalidate)`);
  else if (scoped.name && service.service !== scoped.name) {
    problems.push(`${SELF_REFERENCE_BINDING} points at "${service.service}" but this environment deploys "${scoped.name}"`);
  }

  const otherIds = Object.entries({ "": config, ...(config.env ?? {}) })
    .filter(([name]) => name !== (environment ?? ""))
    .flatMap(([, other]) => (other.kv_namespaces ?? []).filter((entry) => entry.binding === KV_CACHE_BINDING).map((entry) => entry.id));
  if (kv?.id && otherIds.includes(kv.id)) problems.push(`${KV_CACHE_BINDING} id is shared with another environment — each needs its own namespace`);

  return { kvId: kv?.id ?? null, selfReference: service?.service ?? null, problems };
}

/** Parses wrangler.jsonc: strips // comments and trailing commas (both valid JSONC). */
export function readWranglerConfig(source) {
  const withoutComments = source.replace(/^\s*\/\/.*$/gm, "").replace(/(?<![:"])\/\/.*$/gm, "");
  const withoutTrailingCommas = withoutComments.replace(/,(\s*[}\]])/g, "$1");
  return JSON.parse(withoutTrailingCommas);
}

/** Pure: classify a list of secret names without exposing them. */
export function classifySecretNames(names) {
  return {
    hasRequired: names.includes(REQUIRED_SECRET),
    tokenLikeCount: names.filter((name) => TOKEN_LIKE.test(name)).length,
    total: names.length,
  };
}

function envConfig(config, environment) {
  return environment ? config.env?.[environment] ?? {} : config;
}

function main() {
  const environment = process.argv.includes("--env") ? process.argv[process.argv.indexOf("--env") + 1] : "";
  const config = readWranglerConfig(readFileSync("wrangler.jsonc", "utf8"));
  const scoped = envConfig(config, environment);
  const label = environment || "preview (top-level)";
  const problems = [];

  console.log(`Checking bindings for ${label} → worker "${scoped.name ?? "(unnamed)"}"`);

  // 1. Non-secret vars that must be present.
  for (const key of ["SITE_NOINDEX", "CATALOG_SOURCE", "SHOPIFY_STORE_DOMAIN", "SHOPIFY_STOREFRONT_API_VERSION"]) {
    if (!scoped.vars?.[key]) problems.push(`missing var ${key}`);
  }
  if (scoped.vars?.CATALOG_SOURCE !== "shopify") {
    problems.push(`CATALOG_SOURCE must be "shopify" so a missing token fails loudly (got "${scoped.vars?.CATALOG_SOURCE}")`);
  }

  // 2. Secret binding — names only, never values. An empty list from a Worker
  //    that exists is a FAILURE (the secret is missing), not a reason to skip.
  //    Only an errored command (Worker not created yet) skips the check.
  let names = null;
  try {
    const args = ["wrangler", "secret", "list", ...(environment ? ["--env", environment] : [])];
    names = JSON.parse(execFileSync("npx", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }))
      .map((entry) => entry.name ?? "");
  } catch {
    console.log("  ! could not list secrets (Worker may not exist yet) — secret check SKIPPED");
  }
  if (names !== null) {
    const { hasRequired, tokenLikeCount } = classifySecretNames(names);
    if (!hasRequired) problems.push(`required secret ${REQUIRED_SECRET} is not set`);
    if (tokenLikeCount > 0) problems.push(`${tokenLikeCount} secret name(s) look like a token value — delete and rotate`);
    console.log(`  secrets: ${names.length} total, required present: ${hasRequired}, token-like names: ${tokenLikeCount}`);
  }

  // 3. Cache bindings — required. Without them every request re-renders and
  //    re-queries Shopify, which is what caused the production CPU failures.
  const cache = checkCacheBindings(config, environment);
  problems.push(...cache.problems);
  console.log(`  cache: ${KV_CACHE_BINDING} ${cache.kvId ? "bound" : "MISSING"}, ${SELF_REFERENCE_BINDING} → ${cache.selfReference ?? "MISSING"}`);

  if (problems.length) {
    console.error("\nFAIL:");
    for (const problem of problems) console.error(`  - ${problem}`);
    process.exit(1);
  }
  console.log("\nPASS: configuration and bindings are consistent.");
}

if (import.meta.url === `file://${process.argv[1]}`) main();

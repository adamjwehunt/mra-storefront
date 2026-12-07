#!/usr/bin/env node
// Invalidates cached Shopify catalog renders and data in a Worker's KV
// incremental cache.
//
//   pnpm cache:purge-shopify --env preview                 # dry run (default)
//   pnpm cache:purge-shopify --env production --confirm    # actually delete
//   pnpm cache:purge-shopify --env production --build-id <id> --confirm
//
// Dry run is the DEFAULT: nothing is deleted unless --confirm is passed. The
// deletion is scoped by key prefix so it can never touch another binding, and a
// production purge additionally requires the environment to be named explicitly.
//
// This is a recovery/rollout tool, not routine maintenance — entries expire on
// their own TTL and every deploy starts a fresh key space. Reach for it when a
// bad value was cached, or to force the catalog to re-read Shopify immediately.
//
// Purging is safe: entries are derived data and are rebuilt on the next request.
// The cost is a burst of Shopify reads and slower first renders while it refills.
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readWranglerConfig, KV_CACHE_BINDING } from "./check-bindings.mjs";
import { readFileSync } from "node:fs";

// Must match the adapter's default (`NEXT_INC_CACHE_KV_PREFIX`), which we do not
// override. Keys look like `incremental-cache/<buildId>/<sha256>.<cacheType>`.
export const CACHE_KEY_PREFIX = "incremental-cache";
const ENVIRONMENTS = { preview: "", production: "production" };

export function parseArgs(argv) {
  const options = { env: "", confirm: false, buildId: "" };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--env") options.env = argv[++i] || "";
    else if (argv[i] === "--build-id") options.buildId = argv[++i] || "";
    else if (argv[i] === "--confirm") options.confirm = true;
    else if (argv[i] === "--dry-run") options.confirm = false;
    else throw new Error(`Unknown option: ${argv[i]}`);
  }
  if (!(options.env in ENVIRONMENTS)) {
    throw new Error(`--env must be one of: ${Object.keys(ENVIRONMENTS).join(", ")}`);
  }
  return options;
}

/** Pure: the key prefix a purge is scoped to. A build id narrows it to one release. */
export function purgePrefix(buildId = "") {
  return buildId ? `${CACHE_KEY_PREFIX}/${buildId}/` : `${CACHE_KEY_PREFIX}/`;
}

/** Pure: refuse anything that would reach outside the incremental cache. */
export function assertScopedKeys(keys, prefix) {
  const stray = keys.filter((key) => !key.startsWith(prefix));
  if (stray.length) throw new Error(`refusing to delete ${stray.length} key(s) outside "${prefix}"`);
  return keys;
}

function wrangler(args, wranglerEnv) {
  return execFileSync("npx", ["wrangler", ...args, ...(wranglerEnv ? ["--env", wranglerEnv] : [])], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  const wranglerEnv = ENVIRONMENTS[options.env];
  const config = readWranglerConfig(readFileSync("wrangler.jsonc", "utf8"));
  const scoped = wranglerEnv ? config.env[wranglerEnv] : config;
  const namespace = (scoped.kv_namespaces ?? []).find((entry) => entry.binding === KV_CACHE_BINDING);
  if (!namespace?.id) throw new Error(`${KV_CACHE_BINDING} is not bound for ${options.env}`);

  const prefix = purgePrefix(options.buildId);
  console.log(`Environment : ${options.env} (worker "${scoped.name}")`);
  console.log(`Namespace   : ${KV_CACHE_BINDING} ${namespace.id}`);
  console.log(`Key prefix  : ${prefix}`);
  console.log(`Mode        : ${options.confirm ? "DELETE" : "dry run (pass --confirm to delete)"}\n`);

  const keys = JSON.parse(wrangler(["kv", "key", "list", "--binding", KV_CACHE_BINDING, "--prefix", prefix, "--remote"], wranglerEnv))
    .map((entry) => entry.name);
  assertScopedKeys(keys, prefix);

  if (!keys.length) {
    console.log("Nothing cached under this prefix. Nothing to do.");
    return;
  }
  console.log(`Matched ${keys.length} key(s). Sample:`);
  for (const key of keys.slice(0, 5)) console.log(`  ${key}`);
  if (keys.length > 5) console.log(`  … ${keys.length - 5} more`);

  if (!options.confirm) {
    console.log(`\nDry run — nothing deleted. Re-run with --confirm to delete these ${keys.length} key(s).`);
    return;
  }

  const file = join(mkdtempSync(join(tmpdir(), "kv-purge-")), "keys.json");
  writeFileSync(file, JSON.stringify(keys));
  wrangler(["kv", "bulk", "delete", file, "--binding", KV_CACHE_BINDING, "--remote", "--force"], wranglerEnv);
  console.log(`\nDeleted ${keys.length} key(s). The next request for each route re-renders and re-reads Shopify.`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    main();
  } catch (error) {
    console.error(`Cache purge failed: ${error.message}`);
    process.exitCode = 1;
  }
}

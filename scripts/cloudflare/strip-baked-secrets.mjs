#!/usr/bin/env node
// Removes secret env vars from the OpenNext-generated env bundle so the
// deployed Worker never ships them. OpenNext's build writes
// `.open-next/cloudflare/next-env.mjs` from the project's `.env*` files
// (including the git-ignored `.env.local`) and uses those values as a
// runtime `??=` fallback. Stripping the secret keys forces the Worker to read
// them only from Cloudflare Worker secrets at runtime.
//
// Run after `opennextjs-cloudflare build` and before `wrangler deploy`.
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { SECRET_ENV_NAMES } from "./secret-env-names.mjs";

/** Pure transform: strip secret keys from an OpenNext next-env.mjs source. */
export function stripSecretsFromEnvModule(source, secretNames = SECRET_ENV_NAMES) {
  let removed = 0;
  // Each line looks like: export const <mode> = {<json>};
  const output = source.replace(/export const (\w+) = (\{.*\});/g, (_line, mode, json) => {
    const values = JSON.parse(json);
    for (const name of secretNames) {
      if (name in values) { delete values[name]; removed += 1; }
    }
    return `export const ${mode} = ${JSON.stringify(values)};`;
  });
  return { output, removed };
}

async function main() {
  const envFile = resolve(process.cwd(), ".open-next/cloudflare/next-env.mjs");
  const source = await readFile(envFile, "utf8").catch(() => {
    console.error(`strip-baked-secrets: ${envFile} not found. Run \`opennextjs-cloudflare build\` first.`);
    process.exit(1);
  });
  const { output, removed } = stripSecretsFromEnvModule(source);
  await writeFile(envFile, output);
  console.log(`strip-baked-secrets: removed ${removed} secret value(s) from the Worker env bundle (${SECRET_ENV_NAMES.join(", ")}).`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();

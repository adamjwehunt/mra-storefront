#!/usr/bin/env node
// Fails the build if any secret value or secret env assignment appears in the
// deployed Worker output. Scans every file under `.open-next` (the bundle that
// `wrangler deploy` uploads). Run after strip-baked-secrets.
import { readdir, readFile, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { SECRET_ENV_NAMES, SECRET_VALUE_PATTERNS } from "./secret-env-names.mjs";

// A baked secret would appear as `SHOPIFY_..._TOKEN":"<value>"` or an inline
// assignment. Flag the env name only when it is paired with a non-empty value.
const assignmentPatterns = SECRET_ENV_NAMES.map(
  (name) => new RegExp(`${name}["']?\\s*[:=]\\s*["']([^"']+)["']`),
);

/** Pure scan of a single text blob; returns an array of finding messages. */
export function scanTextForSecrets(text, label = "input") {
  const findings = [];
  for (const pattern of SECRET_VALUE_PATTERNS) {
    if (pattern.test(text)) findings.push(`${label}: matches secret value pattern ${pattern}`);
  }
  for (const pattern of assignmentPatterns) {
    const match = text.match(pattern);
    if (match && match[1].trim()) findings.push(`${label}: secret env assigned a value (${match[0].slice(0, 48)}…)`);
  }
  return findings;
}

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else yield path;
  }
}

async function main() {
  const root = resolve(process.cwd(), ".open-next");
  const findings = [];
  for await (const path of walk(root)) {
    if ((await stat(path)).size > 12_000_000) continue; // skip huge binaries
    let text;
    try { text = await readFile(path, "utf8"); } catch { continue; }
    findings.push(...scanTextForSecrets(text, path));
  }
  if (findings.length) {
    console.error("scan-worker-secrets: FAIL — secret material found in Worker output:");
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  console.log("scan-worker-secrets: pass — no secret values or secret env assignments in the Worker output.");
}

if (import.meta.url === `file://${process.argv[1]}`) main();

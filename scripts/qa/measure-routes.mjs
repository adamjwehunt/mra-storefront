#!/usr/bin/env node
// Reproducible, bounded latency measurement for catalog routes. Used to compare
// before/after the KV incremental cache. Sequential requests only — never a
// load test. Latency here is end-to-end wall time (network + Worker), NOT CPU
// time; CPU comes from `wrangler tail`.
//
//   node scripts/qa/measure-routes.mjs --base-url https://marisariveraart.com [--samples 3] [--json]
const DEFAULT_ROUTES = [
  "/shop", "/prints", "/stickers", "/pins", "/cards",
  "/products/autumn-cat-art-print-fall-leaves-cozy-home-decor",
  "/products/abstract-landscape-art-print-ghostly-sky-signed-matte-finish-8x10",
  "/products/catphomet-art-print-baphomet-cat-self-love-art",
  "/", "/sitemap.xml", "/api/shop-products?page=1",
];

function parseArgs(argv) {
  const options = { baseUrl: "", samples: 3, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--base-url") options.baseUrl = argv[++i] || "";
    else if (argv[i] === "--samples") options.samples = Number(argv[++i]) || 3;
    else if (argv[i] === "--json") options.json = true;
    else throw new Error(`Unknown option: ${argv[i]}`);
  }
  if (!/^https?:\/\//.test(options.baseUrl)) throw new Error("--base-url must be an http(s) URL.");
  return options;
}

async function timeRequest(url) {
  const started = Date.now();
  const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
  const body = await response.text();
  return { ms: Date.now() - started, status: response.status, bytes: Buffer.byteLength(body), body };
}

export async function measureRoutes({ baseUrl, samples = 3, routes = DEFAULT_ROUTES, timer = timeRequest }) {
  const origin = baseUrl.replace(/\/$/, "");
  const results = [];
  for (const route of routes) {
    const separator = route.includes("?") ? "&" : "?";
    // First request uses a unique query so it cannot be served by an edge cache
    // — this approximates a cold path. Repeats use the canonical URL.
    const cold = await timer(`${origin}${route}${separator}measure=${Date.now()}`);
    const warm = [];
    for (let i = 0; i < samples; i += 1) warm.push(await timer(`${origin}${route}`));
    const warmMs = warm.map((w) => w.ms).sort((a, b) => a - b);
    results.push({
      route,
      status: cold.status,
      bytes: cold.bytes,
      coldMs: cold.ms,
      warmMedianMs: warmMs[Math.floor(warmMs.length / 2)],
      warmMinMs: warmMs[0],
      warmMaxMs: warmMs[warmMs.length - 1],
    });
  }
  return { baseUrl: origin, samples, results };
}

function print(report) {
  console.log(`Measured ${report.baseUrl} (${report.samples} warm samples per route)\n`);
  console.log("  route                                              status  bytes    cold   warm(med)  warm(min-max)");
  for (const r of report.results) {
    console.log(
      `  ${r.route.padEnd(50)} ${String(r.status).padEnd(6)} ${String(r.bytes).padEnd(8)} ${String(r.coldMs + "ms").padEnd(7)} ${String(r.warmMedianMs + "ms").padEnd(10)} ${r.warmMinMs}-${r.warmMaxMs}ms`,
    );
  }
  console.log("\nNote: wall time (network + Worker), not CPU time. Use `wrangler tail` for CPU.");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const report = await measureRoutes(options);
    if (options.json) console.log(JSON.stringify(report, null, 2));
    else print(report);
  } catch (error) {
    console.error(`Measurement failed: ${error.message}`);
    process.exitCode = 1;
  }
}

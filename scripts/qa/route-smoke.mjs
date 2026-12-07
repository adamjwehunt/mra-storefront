#!/usr/bin/env node

export const PUBLIC_ROUTE_PATHS = [
  "/", "/work", "/shop", "/prints", "/stickers", "/pins", "/cards",
  "/cart", "/about", "/contact", "/robots.txt", "/sitemap.xml",
];
export const DEV_ONLY_ROUTE_PATHS = ["/dev/raw-art-review", "/dev/raw-art-site-preview"];
export const EXPECTED_NOT_FOUND_PATHS = ["/route-smoke-unknown-category", "/shop/category/route-smoke-unknown", "/products/route-smoke-unknown"];

export function parseArguments(argv) {
  const options = { baseUrl: "http://localhost:3000", productHandle: "", expectProductionGates: false };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--base-url") options.baseUrl = argv[++index] || "";
    else if (argument === "--product-handle") options.productHandle = argv[++index] || "";
    else if (argument === "--expect-production-gates") options.expectProductionGates = true;
    else throw new Error(`Unknown option: ${argument}`);
  }
  if (!/^https?:\/\//.test(options.baseUrl)) throw new Error("--base-url must be an http(s) URL.");
  return options;
}

export function findRepresentativeProductHandle(html) {
  const match = html.match(/href=["']\/products\/([a-z0-9-]+)["']/i);
  return match?.[1] ?? null;
}

export function findInternalLinks(html, pattern) {
  return [...html.matchAll(/href=["']([^"']+)["']/gi)]
    .map((match) => match[1].replaceAll("&amp;", "&"))
    .filter((href) => pattern.test(href))
    .filter((href, index, values) => values.indexOf(href) === index);
}

function serializedStringValues(html, field) {
  const expression = new RegExp(`\\\\?"${field}\\\\?":\\\\?"([^"\\\\]+)`, "gi");
  return [...html.matchAll(expression)].map((match) => match[1].replaceAll("\\u0026", "&")).filter((value, index, values) => values.indexOf(value) === index);
}

function categoryHandle(value) {
  return value.toLocaleLowerCase("en-US").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

export function findSerializedCategoryPaths(html) {
  return serializedStringValues(html, "productType").map(categoryHandle).filter(Boolean).map((handle) => `/shop/category/${handle}`);
}

export function findSerializedTagPath(html) {
  const match = html.match(/\\?"tags\\?":\[((?:[^\]]|\\\])*)\]/i);
  if (!match) return null;
  const first = match[1].match(/\\?"([^"\\]+)\\?"/);
  return first ? `/shop?tag=${encodeURIComponent(first[1].replaceAll("\\u0026", "&"))}` : null;
}

async function checkPath({ origin, path, expectedStatus, fetcher, readText = false, acceptStreamedNotFound = false, requireNoindexOnStreamedNotFound = false }) {
  const response = await fetcher(`${origin}${path}`, { redirect: "follow" });
  const wantsBody = readText || acceptStreamedNotFound || requireNoindexOnStreamedNotFound;
  const text = wantsBody ? await response.text() : (await response.body?.cancel(), "");
  const isStreamedNotFoundBody = response.status === 200 && /NEXT_HTTP_ERROR_FALLBACK;404|This page could not be found/i.test(text);
  const hasNoindex = /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(text);
  // Segments with a loading boundary stream a 200 shell before notFound() can set a
  // real status; production accepts that only when the streamed 404 carries noindex.
  const streamedNotFound = (acceptStreamedNotFound && isStreamedNotFoundBody)
    || (requireNoindexOnStreamedNotFound && isStreamedNotFoundBody && hasNoindex);
  const note = streamedNotFound ? (requireNoindexOnStreamedNotFound ? "streamed not-found with noindex" : "streamed development not-found") : undefined;
  return { check: { path, expectedStatus, actualStatus: response.status, passed: response.status === expectedStatus || streamedNotFound, ...(note ? { note } : {}) }, text };
}

export async function runRouteSmoke({ baseUrl = "http://localhost:3000", productHandle = "", expectProductionGates = false, fetcher = fetch } = {}) {
  const origin = baseUrl.replace(/\/$/, "");
  const checks = [];
  let shopHtml = "";
  for (const path of PUBLIC_ROUTE_PATHS) {
    const result = await checkPath({ origin, path, expectedStatus: 200, fetcher, readText: path === "/shop" });
    if (path === "/shop") shopHtml = result.text;
    checks.push(result.check);
  }
  const discoveredProductPaths = findInternalLinks(shopHtml, /^\/products\/[a-z0-9-]+$/i).slice(0, 3);
  const explicitProductPath = productHandle ? `/products/${productHandle}` : "";
  const productPaths = [...new Set([explicitProductPath, ...discoveredProductPaths].filter(Boolean))].slice(0, 3);
  if (!productPaths.length) throw new Error("No representative product link was found on /shop; pass --product-handle explicitly.");
  let productHtml = "";
  for (const [index, path] of productPaths.entries()) {
    const result = await checkPath({ origin, path, expectedStatus: 200, fetcher, readText: index === 0 });
    if (index === 0) productHtml = result.text;
    checks.push(result.check);
  }
  const categoryPaths = [...new Set([...findInternalLinks(shopHtml, /^\/shop\/category\/[a-z0-9-]+$/i), ...findSerializedCategoryPaths(shopHtml)])];
  for (const path of categoryPaths) checks.push((await checkPath({ origin, path, expectedStatus: 200, fetcher })).check);
  const discoveredTagPath = findInternalLinks(productHtml, /^\/shop\?tag=.+/i)[0] || findSerializedTagPath(productHtml);
  if (discoveredTagPath) checks.push((await checkPath({ origin, path: discoveredTagPath, expectedStatus: 200, fetcher })).check);
  checks.push((await checkPath({ origin, path: "/shop?tag=route-smoke-unknown", expectedStatus: 200, fetcher })).check);
  for (const path of EXPECTED_NOT_FOUND_PATHS) checks.push((await checkPath({ origin, path, expectedStatus: 404, fetcher, acceptStreamedNotFound: !expectProductionGates, requireNoindexOnStreamedNotFound: expectProductionGates })).check);
  for (const path of DEV_ONLY_ROUTE_PATHS) {
    const expectedStatus = expectProductionGates ? 404 : 200;
    checks.push((await checkPath({ origin, path, expectedStatus, fetcher })).check);
  }
  return { baseUrl: origin, mode: expectProductionGates ? "production-gate" : "development", representativeHandle: productPaths[0].split("/").at(-1), representativeHandles: productPaths.map((path) => path.split("/").at(-1)), discoveredCategoryPaths: categoryPaths, discoveredTagPath: discoveredTagPath || null, passed: checks.every((check) => check.passed), checks };
}

function print(report) {
  for (const check of report.checks) console.log(`${check.passed ? "PASS" : "FAIL"} ${check.actualStatus} ${check.path} (expected ${check.expectedStatus}${check.note ? `; ${check.note}` : ""})`);
  console.log(`Route smoke ${report.passed ? "passed" : "failed"}: ${report.checks.filter((check) => check.passed).length}/${report.checks.length} checks.`);
}

if (process.argv[1]?.endsWith("route-smoke.mjs")) {
  try {
    const report = await runRouteSmoke(parseArguments(process.argv.slice(2)));
    print(report);
    if (!report.passed) process.exitCode = 1;
  } catch (error) {
    console.error(`Route smoke failed: ${error.message}`);
    process.exitCode = 1;
  }
}

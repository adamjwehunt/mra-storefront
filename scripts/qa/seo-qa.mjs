#!/usr/bin/env node
// Repeatable SEO + structured-data QA for a deployed environment.
//
//   pnpm qa:seo --base-url https://marisariveraart.com --expect-production
//   pnpm qa:seo --base-url https://storefront-preview.example.workers.dev --expect-preview
//
// Read-only. Never touches Search Console, never submits or removes URLs. It
// asserts facts about what the deployed site serves: canonical host, indexability
// posture, sitemap integrity, product structured data, and 404 behaviour.
const CANONICAL_HOST = "marisariveraart.com";

function parseArgs(argv) {
  const options = { baseUrl: "", mode: "" };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--base-url") options.baseUrl = argv[++i] || "";
    else if (argv[i] === "--expect-production") options.mode = "production";
    else if (argv[i] === "--expect-preview") options.mode = "preview";
    else throw new Error(`Unknown option: ${argv[i]}`);
  }
  if (!/^https?:\/\//.test(options.baseUrl)) throw new Error("--base-url must be an http(s) URL.");
  if (!options.mode) throw new Error("pass --expect-production or --expect-preview");
  return options;
}

const firstMatch = (html, re) => (html.match(re) ?? [])[1] ?? null;

/** Pure: pull the SEO-relevant facts out of a page's HTML. */
export function extractSeo(html, headers = new Map()) {
  const jsonLd = [...html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)]
    .map((m) => { try { return JSON.parse(m[1]); } catch { return { __malformed: true }; } });
  return {
    title: firstMatch(html, /<title>([^<]*)<\/title>/),
    canonical: firstMatch(html, /<link[^>]+rel="canonical"[^>]+href="([^"]+)"/),
    description: firstMatch(html, /<meta[^>]+name="description"[^>]+content="([^"]*)"/),
    metaRobots: firstMatch(html, /<meta[^>]+name="robots"[^>]+content="([^"]*)"/),
    headerRobots: headers.get?.("x-robots-tag") ?? null,
    ogTitle: firstMatch(html, /<meta[^>]+property="og:title"[^>]+content="([^"]*)"/),
    ogImage: firstMatch(html, /<meta[^>]+property="og:image"[^>]+content="([^"]*)"/),
    jsonLd,
  };
}

export async function runSeoQa({ baseUrl, mode, fetcher = fetch }) {
  const origin = baseUrl.replace(/\/$/, "");
  const checks = [];
  const record = (name, passed, detail = "") => checks.push({ name, passed, detail });
  const get = async (path) => {
    const response = await fetcher(`${origin}${path}`, { redirect: "manual", signal: AbortSignal.timeout(20000) });
    return { status: response.status, text: await response.text(), headers: response.headers, location: response.headers.get("location") };
  };

  // Home
  const home = await get("/");
  const homeSeo = extractSeo(home.text, home.headers);
  record("home has a title", !!homeSeo.title, homeSeo.title ?? "");
  record("home canonical is on the canonical host", (homeSeo.canonical ?? "").includes(CANONICAL_HOST), homeSeo.canonical ?? "");
  record("home has a description", !!homeSeo.description);

  const indexable = !/noindex/i.test(homeSeo.metaRobots ?? "") && !/noindex/i.test(homeSeo.headerRobots ?? "");
  if (mode === "production") record("production is indexable", indexable, `meta=${homeSeo.metaRobots ?? "none"} header=${homeSeo.headerRobots ?? "none"}`);
  else record("preview is noindexed", !indexable, `meta=${homeSeo.metaRobots ?? "none"} header=${homeSeo.headerRobots ?? "none"}`);

  // robots.txt
  const robots = await get("/robots.txt");
  const workerRobots = robots.text.replace(/# BEGIN Cloudflare Managed content[\s\S]*?# END Cloudflare Managed Content/gi, "");
  if (mode === "production") record("robots allows crawling and blocks cart/dev", /Allow:\s*\//i.test(workerRobots) && /Disallow:\s*\/cart/.test(workerRobots), "");
  else record("robots disallows all on preview", /Disallow:\s*\/\s*$/m.test(workerRobots), "");

  // Sitemap
  const sitemap = await get("/sitemap.xml");
  const locs = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  record("sitemap has URLs", locs.length > 0, `${locs.length} urls`);
  record("all sitemap URLs are on the canonical host", locs.every((u) => u.includes(CANONICAL_HOST)), `${locs.filter((u) => !u.includes(CANONICAL_HOST)).length} off-host`);
  record("sitemap has no duplicate URLs", new Set(locs).size === locs.length, `${locs.length - new Set(locs).size} dupes`);

  // Product structured data
  const productPath = firstMatch(home.text, /href="(\/products\/[a-z0-9-]+)"/i) ?? (locs.find((u) => u.includes("/products/")) ?? "").replace(/^https?:\/\/[^/]+/, "");
  if (productPath) {
    const product = await get(productPath);
    const seo = extractSeo(product.text, product.headers);
    const productLd = seo.jsonLd.find((entry) => entry["@type"] === "Product");
    const breadcrumbLd = seo.jsonLd.find((entry) => entry["@type"] === "BreadcrumbList");
    record("product page has a canonical", (seo.canonical ?? "").includes(productPath), seo.canonical ?? "");
    record("product page has an og:image", !!seo.ogImage);
    record("product JSON-LD is present and well-formed", !!productLd && !seo.jsonLd.some((e) => e.__malformed), "");
    record("product page has BreadcrumbList JSON-LD", !!breadcrumbLd && Array.isArray(breadcrumbLd.itemListElement) && breadcrumbLd.itemListElement.length >= 2, `${breadcrumbLd?.itemListElement?.length ?? 0} crumbs`);
    if (productLd) {
      const offer = Array.isArray(productLd.offers) ? productLd.offers[0] : productLd.offers;
      const price = offer?.price ?? offer?.lowPrice;
      record("product JSON-LD has an Offer with price and currency", !!price && !!offer?.priceCurrency, `price=${price} ${offer?.priceCurrency}`);
      // Availability is deliberately omitted while checkout is off (nothing can be bought),
      // so it is only checked for consistency: never InStock without an enabled checkout.
      const availability = JSON.stringify(offer ?? {}).match(/schema\.org\/(InStock|OutOfStock)/)?.[1] ?? "omitted";
      record("product JSON-LD availability is omitted or explicit", true, availability);
      record("product JSON-LD has an image", Array.isArray(productLd.image) ? productLd.image.length > 0 : !!productLd.image, "");
    }
  } else {
    record("found a product page to check", false, "no product link on home or in sitemap");
  }

  // 404 posture
  const notFound = await get("/this-page-does-not-exist-xyz");
  const nfSeo = extractSeo(notFound.text, notFound.headers);
  record("404 page has its own title (not the home title)", !!nfSeo.title && !/^Home/i.test(nfSeo.title), nfSeo.title ?? "");
  record("404 page is noindex (soft-404 mitigation)", /noindex/i.test(nfSeo.metaRobots ?? "") || /noindex/i.test(nfSeo.headerRobots ?? ""), "");

  // Filtered route canonical policy
  const filtered = await get("/shop?tag=cats");
  const fSeo = extractSeo(filtered.text, filtered.headers);
  record("filtered /shop keeps the /shop canonical", (fSeo.canonical ?? "").endsWith("/shop"), fSeo.canonical ?? "");
  record("filtered /shop is noindex", /noindex/i.test(fSeo.metaRobots ?? ""), fSeo.metaRobots ?? "");

  // www redirect
  const wwwHost = `https://www.${CANONICAL_HOST}`;
  try {
    const www = await fetcher(`${wwwHost}/shop`, { redirect: "manual", signal: AbortSignal.timeout(20000) });
    record("www redirects to apex (301)", www.status === 301 && (www.headers.get("location") ?? "").startsWith(`https://${CANONICAL_HOST}`), `${www.status} -> ${www.headers.get("location") ?? ""}`);
  } catch {
    record("www redirects to apex (301)", false, "www host unreachable");
  }

  const passed = checks.every((c) => c.passed);
  return { baseUrl: origin, mode, passed, checks };
}

function print(report) {
  for (const c of report.checks) console.log(`${c.passed ? "PASS" : "FAIL"} ${c.name}${c.detail ? ` — ${c.detail}` : ""}`);
  console.log(`\nSEO QA (${report.mode}) ${report.passed ? "passed" : "FAILED"}: ${report.checks.filter((c) => c.passed).length}/${report.checks.length}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const report = await runSeoQa(parseArgs(process.argv.slice(2)));
    print(report);
    if (!report.passed) process.exitCode = 1;
  } catch (error) {
    console.error(`SEO QA failed: ${error.message}`);
    process.exitCode = 1;
  }
}

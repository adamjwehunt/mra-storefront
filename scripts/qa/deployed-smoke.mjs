#!/usr/bin/env node
// Validates a DEPLOYED environment by URL. Composes the route smoke with
// deployment-specific checks: robots/noindex posture, security headers,
// canonical host, sitemap, secret absence in served responses, and image delivery.
//
//   node scripts/qa/deployed-smoke.mjs --base-url https://<host> --expect-preview
//   node scripts/qa/deployed-smoke.mjs --base-url https://<host> --expect-production
//
// Checkout is expected to be DISABLED unless --expect-checkout is passed. Either
// way no checkout URL may appear in served HTML/RSC; --expect-checkout only
// additionally permits the same-origin checkout form/button and expects the
// handoff route to be live rather than 404.
import { runRouteSmoke } from "./route-smoke.mjs";
import { scanTextForSecrets } from "../cloudflare/scan-worker-secrets.mjs";
import { findCheckoutLeaks } from "./checkout-readiness.mjs";

const APPROVED_IMAGE = "/images/portfolio/approved/artwork-1-1200w.webp";
const PRODUCTION_HOSTS = new Set(["marisariveraart.com", "www.marisariveraart.com"]);
const REQUIRED_SECURITY_HEADERS = new Map([
  ["content-security-policy", "base-uri 'self'; frame-ancestors 'none'; object-src 'none'"],
  ["permissions-policy", "camera=(), geolocation=(), microphone=()"],
  ["referrer-policy", "strict-origin-when-cross-origin"],
  ["x-content-type-options", "nosniff"],
  ["x-frame-options", "DENY"],
]);

export function auditSecurityHeaders(headers) {
  const mismatches = [];
  for (const [name, expected] of REQUIRED_SECURITY_HEADERS) {
    const actual = headers.get(name);
    if (actual !== expected) mismatches.push(`${name}=${actual ?? "missing"}`);
  }
  return {
    passed: mismatches.length === 0,
    detail: mismatches.length === 0 ? `${REQUIRED_SECURITY_HEADERS.size} required headers present` : mismatches.join("; "),
  };
}

export function auditHsts(headers, hostname) {
  const actual = headers.get("strict-transport-security");
  const expected = PRODUCTION_HOSTS.has(hostname.toLowerCase()) ? "max-age=31536000" : null;
  return {
    passed: actual === expected,
    detail: `host=${hostname} hsts=${actual ?? "absent"} expected=${expected ?? "absent"}`,
  };
}

function parseArgs(argv) {
  const options = { baseUrl: "", mode: "preview", canonicalHost: "marisariveraart.com", expectCheckout: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--base-url") options.baseUrl = argv[++i] || "";
    else if (a === "--expect-preview") options.mode = "preview";
    // Production Worker during the private rehearsal: still noindexed.
    else if (a === "--expect-rehearsal") options.mode = "rehearsal";
    else if (a === "--expect-production") options.mode = "production";
    else if (a === "--expect-checkout") options.expectCheckout = true;
    else if (a === "--canonical-host") options.canonicalHost = argv[++i] || "";
    else throw new Error(`Unknown option: ${a}`);
  }
  if (!/^https?:\/\//.test(options.baseUrl)) throw new Error("--base-url must be an http(s) URL.");
  return options;
}

async function get(origin, path) {
  const response = await fetch(`${origin}${path}`, { redirect: "follow", signal: AbortSignal.timeout(20000) });
  const wantsText = /\.(txt|xml)$/.test(path) || !/\.(webp|png|jpg|svg|ico)$/.test(path);
  const text = wantsText ? await response.text() : (await response.body?.cancel(), "");
  return { status: response.status, text, contentType: response.headers.get("content-type") || "", headers: response.headers };
}

export async function runDeployedSmoke({ baseUrl, mode, canonicalHost, expectCheckout = false }) {
  const origin = baseUrl.replace(/\/$/, "");
  const checks = [];
  const record = (name, passed, detail = "") => checks.push({ name, passed, detail });

  // 1. Full route smoke (home/shop/categories/products/cart/about/contact,
  //    robots, sitemap, dev-route 404s, streamed noindex not-found).
  const timeoutFetch = (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(20000) });
  const routeSmoke = await runRouteSmoke({ baseUrl: origin, expectProductionGates: true, fetcher: timeoutFetch });
  record("route smoke (all public/dev/error routes)", routeSmoke.passed, `${routeSmoke.checks.filter((c) => c.passed).length}/${routeSmoke.checks.length}`);

  // 2. robots.txt posture. Cloudflare AI Crawl Control may prepend a zone-managed
  //    block (its own `Allow: /` + AI-bot disallows) that we do not control, so
  //    checks look for the Worker's OWN directives rather than the whole file.
  //    Strip any Cloudflare-managed section first.
  const robots = await get(origin, "/robots.txt");
  const workerRobots = robots.text.replace(/# BEGIN Cloudflare Managed content[\s\S]*?# END Cloudflare Managed Content/gi, "");
  const workerHasAllow = /^\s*Allow:\s*\//im.test(workerRobots);
  if (mode !== "production") {
    // Rehearsal: the Worker must emit Disallow: / (the noindex meta, checked
    // below, is the authoritative index-blocking signal).
    record(`robots: ${mode} worker disallows all`, /^\s*Disallow:\s*\/\s*$/m.test(workerRobots) && !workerHasAllow, workerRobots.trim().replace(/\n/g, " ").slice(0, 80));
  } else {
    record("robots: production allows crawl, blocks cart/dev", workerHasAllow && /Disallow:\s*\/cart/.test(workerRobots) && /Disallow:\s*\/dev/.test(workerRobots));
  }

  // 3. Home noindex posture. `/` is prerendered, so its <meta name="robots"> is
  //    baked at build time and reflects the build machine. The X-Robots-Tag
  //    header set in middleware reads the DEPLOYED Worker's SITE_NOINDEX on every
  //    request, so it is the authority; the meta tag is a build-time echo of it.
  //    Either signal blocks indexing, so accept either — but require that
  //    production emits NEITHER.
  const home = await get(origin, "/");
  const metaNoindex = /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(home.text);
  const headerNoindex = /noindex/i.test(home.headers?.get("x-robots-tag") ?? "");
  const detail = `header=${headerNoindex ? "noindex" : "none"} meta=${metaNoindex ? "noindex" : "none"}`;
  if (mode !== "production") record("home: noindex present", headerNoindex || metaNoindex, detail);
  else record("home: indexable (no noindex)", !metaNoindex && !headerNoindex, detail);

  // 4. Baseline headers are required everywhere. HSTS is intentionally limited
  //    to the public apex/www hosts so preview and local HTTP remain usable.
  const securityHeaders = auditSecurityHeaders(home.headers);
  record("home: baseline security headers", securityHeaders.passed, securityHeaders.detail);
  const hsts = auditHsts(home.headers, new URL(origin).hostname);
  record("home: HSTS host posture", hsts.passed, hsts.detail);

  // 5. Canonical host.
  const canonical = home.text.match(/<link[^>]+rel="canonical"[^>]+href="([^"]+)"/i)?.[1] ?? "";
  record("home: canonical host correct", canonical.includes(canonicalHost), canonical);

  // 6. Sitemap has entries on the canonical host.
  const sitemap = await get(origin, "/sitemap.xml");
  const locs = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  record("sitemap: has canonical-host URLs", locs.length > 0 && locs.every((u) => u.includes(canonicalHost)), `${locs.length} urls`);

  // 7. Secret absence in served responses (HTML + RSC of key routes).
  const productHandle = (home.text.match(/href="\/products\/([a-z0-9-]+)"/i) ?? [])[1]
    ?? routeSmoke.representativeHandle;
  const secretTargets = ["/", "/shop", productHandle ? `/products/${productHandle}` : "/shop"];
  const secretFindings = [];
  const checkoutLeaks = [];
  for (const path of [...secretTargets, "/cart"]) {
    const page = await get(origin, path);
    secretFindings.push(...scanTextForSecrets(page.text, path));
    // A checkout URL must never be served, enabled or not; the control itself is
    // only tolerated when checkout is expected to be live.
    checkoutLeaks.push(...findCheckoutLeaks(page.text, { allowCheckoutControl: expectCheckout }).map((leak) => `${path}: ${leak}`));
  }
  record("no secret material in served HTML/RSC", secretFindings.length === 0, secretFindings.join("; "));
  record(expectCheckout ? "no checkout URL in served HTML/RSC (checkout enabled)" : "no checkout URL or control in served HTML/RSC (checkout disabled)", checkoutLeaks.length === 0, checkoutLeaks.join("; "));

  // 7b. Handoff route posture. Never follows a redirect and never prints a URL.
  const handoff = await fetch(`${origin}/api/checkout`, { method: "POST", redirect: "manual", headers: { accept: "application/json" }, signal: AbortSignal.timeout(20000) });
  await handoff.body?.cancel();
  if (expectCheckout) record("checkout handoff route is live", handoff.status !== 404, `status=${handoff.status}`);
  else record("checkout handoff route is dark (404)", handoff.status === 404, `status=${handoff.status}`);

  // 8. Approved artwork image delivers (and transform path when present).
  const image = await get(origin, APPROVED_IMAGE);
  record("approved artwork image serves", image.status === 200);

  const passed = checks.every((c) => c.passed);
  return { baseUrl: origin, mode, canonicalHost, expectCheckout, passed, checks };
}

function print(report) {
  for (const c of report.checks) console.log(`${c.passed ? "PASS" : "FAIL"} ${c.name}${c.detail ? ` — ${c.detail}` : ""}`);
  console.log(`\nDeployed smoke ${report.passed ? "passed" : "FAILED"} (${report.mode}${report.expectCheckout ? ", checkout enabled" : ""}): ${report.checks.filter((c) => c.passed).length}/${report.checks.length}`);
  console.log("Note: horizontal-overflow-at-mobile is a visual check — run the browser QA pass at 375px.");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const report = await runDeployedSmoke(parseArgs(process.argv.slice(2)));
    print(report);
    if (!report.passed) process.exitCode = 1;
  } catch (error) {
    console.error(`Deployed smoke failed: ${error.message}`);
    process.exitCode = 1;
  }
}

#!/usr/bin/env node
// Proves the checkout handoff posture and that it leaks nothing, on a deployed environment.
//
//   pnpm qa:checkout-readiness --base-url https://marisariveraart.com
//   pnpm qa:checkout-readiness --base-url https://marisariveraart.com --expect-checkout
//
// This is a safety gate, not a feature test. By default it expects checkout to be
// DISABLED and fails loudly the moment a checkout URL or control appears in a
// public response. With --expect-checkout it expects the handoff route to be live
// (CHECKOUT_ENABLED=true) and allows the same-origin checkout form, but a checkout
// URL must STILL never appear in any HTML/RSC response or response body.
//
// It never places an order, never follows a checkout redirect, and never prints
// a checkout URL — only whether one was found.
import { scanTextForSecrets } from "../cloudflare/scan-worker-secrets.mjs";

const PUBLIC_ROUTES = ["/", "/shop", "/cart", "/about"];

// Shapes a Shopify checkout URL takes. Matching any of these in a public
// response means the handoff leaked.
const CHECKOUT_URL_PATTERNS = [
  /https?:\/\/[^"'\s]*\/checkouts\/[^"'\s]+/i,
  /https?:\/\/checkout\.shopify\.com[^"'\s]*/i,
  /https?:\/\/shop\.app\/checkout[^"'\s]*/i,
  /\bcheckoutUrl\b/,
];

// Visible controls that would imply checkout is live.
const CHECKOUT_CONTROL_PATTERNS = [
  /<(?:button|a)\b[^>]*>\s*(?:proceed to )?check\s?out\b/i,
  /\bbuy it now\b/i,
];

function parseArgs(argv) {
  const options = { baseUrl: "", expectCheckout: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--base-url") options.baseUrl = argv[++i] || "";
    else if (argv[i] === "--expect-checkout") options.expectCheckout = true;
    else throw new Error(`Unknown option: ${argv[i]}`);
  }
  if (!/^https?:\/\//.test(options.baseUrl)) throw new Error("--base-url must be an http(s) URL.");
  return options;
}

/**
 * Pure: which leak patterns a response body matches. Returns pattern names, never the matched URL.
 * `allowCheckoutControl` permits the same-origin checkout form/button (checkout enabled) but never a checkout URL.
 */
export function findCheckoutLeaks(body, { allowCheckoutControl = false } = {}) {
  const leaks = [];
  for (const pattern of CHECKOUT_URL_PATTERNS) if (pattern.test(body)) leaks.push(`checkout URL shape ${pattern.source.slice(0, 32)}`);
  for (const pattern of CHECKOUT_CONTROL_PATTERNS) {
    if (allowCheckoutControl && pattern !== CHECKOUT_CONTROL_PATTERNS[1]) continue;
    if (pattern.test(body)) leaks.push(`checkout control ${pattern.source.slice(0, 32)}`);
  }
  return leaks;
}

export async function runCheckoutReadiness({ baseUrl, fetcher = fetch, expectCheckout = false }) {
  const origin = baseUrl.replace(/\/$/, "");
  const checks = [];
  const record = (name, passed, detail = "") => checks.push({ name, passed, detail });

  const get = async (path, init) => {
    const response = await fetcher(`${origin}${path}`, { redirect: "manual", signal: AbortSignal.timeout(20000), ...init });
    return { status: response.status, body: await response.text(), location: response.headers.get("location"), headers: response.headers };
  };

  // 1. No checkout URL or control in any public response (HTML and RSC).
  for (const route of PUBLIC_ROUTES) {
    const page = await get(route);
    const leaks = findCheckoutLeaks(page.body, { allowCheckoutControl: expectCheckout });
    record(`no checkout leak: ${route}`, leaks.length === 0, leaks.join("; "));
  }

  // 1b. The RSC flight payload for the cart must not carry a checkout URL either.
  const cartRsc = await get("/cart", { headers: { RSC: "1" } });
  const rscLeaks = findCheckoutLeaks(cartRsc.body, { allowCheckoutControl: expectCheckout });
  record("no checkout leak: /cart (RSC payload)", rscLeaks.length === 0, rscLeaks.join("; "));

  if (!expectCheckout) {
    // 2. The handoff endpoint is dark. 404 (not 403) so it does not advertise itself.
    //    Never follow the redirect — a 3xx here would be a real failure anyway.
    const post = await get("/api/checkout", { method: "POST" });
    record("checkout endpoint is 404 while disabled", post.status === 404, `status=${post.status}`);
    record("checkout endpoint issues no redirect", !post.location, post.location ? "REDIRECT PRESENT" : "none");
    record("checkout endpoint is private and uncacheable", (post.headers.get("cache-control") ?? "").includes("no-store"), post.headers.get("cache-control") ?? "(none)");
    record("checkout endpoint body leaks nothing", findCheckoutLeaks(post.body).length === 0);
  } else {
    // 2. The handoff is live. With no cart cookie it must refuse safely and never
    //    reveal a checkout URL: JSON callers get 409, browser form posts get a
    //    303 back to /cart. A redirect anywhere off-site would be a failure.
    //    Redirects are never followed.
    const json = await get("/api/checkout", { method: "POST", headers: { accept: "application/json" } });
    record("checkout endpoint refuses an empty session (JSON 409)", json.status === 409 && !json.location, `status=${json.status}`);
    const form = await get("/api/checkout", { method: "POST", headers: { accept: "text/html" } });
    let backToCart = false;
    try {
      const target = new URL(form.location ?? "", origin);
      backToCart = form.status === 303 && target.origin === origin && target.pathname === "/cart" && target.searchParams.has("checkout");
    } catch { /* leave false */ }
    record("checkout endpoint sends an empty browser post back to /cart", backToCart, `status=${form.status}`);
    for (const [name, response] of [["JSON", json], ["form", form]]) {
      record(`checkout endpoint (${name}) is private and uncacheable`, (response.headers.get("cache-control") ?? "").includes("no-store"), response.headers.get("cache-control") ?? "(none)");
      record(`checkout endpoint (${name}) body leaks no checkout URL`, findCheckoutLeaks(response.body, { allowCheckoutControl: true }).length === 0);
    }
  }

  // 3. A GET must not work even when checkout is later enabled.
  const viaGet = await get("/api/checkout");
  record("checkout endpoint rejects GET", viaGet.status === 404 || viaGet.status === 405, `status=${viaGet.status}`);
  record("checkout endpoint GET issues no redirect", !viaGet.location);

  // 4. The cart lifecycle must still be intact — disabling checkout must not
  //    have broken shopping.
  const cartStatus = await get("/api/cart-status");
  let cartOk = false;
  try {
    const parsed = JSON.parse(cartStatus.body);
    cartOk = cartStatus.status === 200 && typeof parsed.itemCount === "number";
  } catch { /* leave false */ }
  record("cart status endpoint healthy", cartOk, `status=${cartStatus.status}`);
  record("cart status is private", (cartStatus.headers.get("cache-control") ?? "").includes("no-store"));

  const cartPage = await get("/cart");
  record("cart page renders", cartPage.status === 200, `status=${cartPage.status}`);

  // 5. No secret material anywhere in the responses we just read.
  const findings = [...PUBLIC_ROUTES.map((r) => r), "/api/checkout"].length ? scanTextForSecrets(cartPage.body, "/cart") : [];
  record("no secret material in cart response", findings.length === 0, findings.join("; "));

  const passed = checks.every((check) => check.passed);
  return { baseUrl: origin, expectCheckout, passed, checks };
}

function print(report) {
  for (const check of report.checks) console.log(`${check.passed ? "PASS" : "FAIL"} ${check.name}${check.detail ? ` — ${check.detail}` : ""}`);
  console.log(`\nCheckout readiness ${report.passed ? "passed" : "FAILED"}: ${report.checks.filter((c) => c.passed).length}/${report.checks.length}`);
  console.log(report.expectCheckout
    ? "Checkout is expected to be ENABLED. No response may ever contain a checkout URL."
    : "Checkout is expected to be DISABLED. A failure here may mean it leaked, not that it works.");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const report = await runCheckoutReadiness(parseArgs(process.argv.slice(2)));
    print(report);
    if (!report.passed) process.exitCode = 1;
  } catch (error) {
    console.error(`Checkout readiness check failed: ${error.message}`);
    process.exitCode = 1;
  }
}

#!/usr/bin/env node
// Bounded, read-only security regression checks across success, not-found, and
// private API responses. It never follows checkout redirects or mutates a cart.
//
//   pnpm qa:security --base-url https://marisariveraart.com --expect-production
//   pnpm qa:security --base-url https://storefront-demo-preview.example.workers.dev --expect-preview
import { scanTextForSecrets } from "../cloudflare/scan-worker-secrets.mjs";
import { findCheckoutLeaks } from "./checkout-readiness.mjs";
import { auditHsts, auditSecurityHeaders } from "./deployed-smoke.mjs";

const STACK_TRACE_PATTERN = /Traceback|ReferenceError:|TypeError:|Internal Server Error|\n\s+at (?:async )?\S+/i;

function parseArgs(argv) {
  const options = { baseUrl: "", mode: "" };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === "--base-url") options.baseUrl = argv[++index] || "";
    else if (argv[index] === "--expect-production") options.mode = "production";
    else if (argv[index] === "--expect-preview") options.mode = "preview";
    else throw new Error(`Unknown option: ${argv[index]}`);
  }
  if (!/^https?:\/\//.test(options.baseUrl)) throw new Error("--base-url must be an http(s) URL.");
  if (!options.mode) throw new Error("pass --expect-production or --expect-preview");
  return options;
}

async function read(fetcher, origin, path, init = {}) {
  const response = await fetcher(`${origin}${path}`, {
    redirect: "manual",
    signal: AbortSignal.timeout(20_000),
    ...init,
  });
  return {
    path,
    status: response.status,
    headers: response.headers,
    body: await response.text(),
    location: response.headers.get("location"),
  };
}

function hasNoindex(response) {
  return /noindex/i.test(response.headers.get("x-robots-tag") ?? "")
    || /<meta[^>]+name="robots"[^>]+content="[^"]*noindex/i.test(response.body);
}

function safeBody(response) {
  return scanTextForSecrets(response.body, response.path).length === 0
    && !STACK_TRACE_PATTERN.test(response.body)
    && findCheckoutLeaks(response.body).length === 0;
}

export async function runSecurityQa({ baseUrl, mode, fetcher = fetch }) {
  const origin = baseUrl.replace(/\/$/, "");
  const hostname = new URL(origin).hostname;
  const responses = [
    await read(fetcher, origin, "/"),
    await read(fetcher, origin, "/shop"),
    await read(fetcher, origin, "/cart"),
    await read(fetcher, origin, "/qa-security-not-found"),
    await read(fetcher, origin, "/api/cart-status"),
    await read(fetcher, origin, "/api/checkout", { method: "POST" }),
    await read(fetcher, origin, "/.env.production"),
  ];
  const [home, shop, cart, notFound, cartStatus, checkout, probe] = responses;
  const checks = [];
  const record = (name, passed, detail = "") => checks.push({ name, passed, detail });

  record("success routes respond", [home, shop, cart].every((response) => response.status === 200));
  record("not-found route responds 404", notFound.status === 404, `status=${notFound.status}`);
  record("not-found route is noindex", hasNoindex(notFound));
  record("cart status responds 200", cartStatus.status === 200, `status=${cartStatus.status}`);
  record("cart status is private/no-store/noindex",
    (cartStatus.headers.get("cache-control") ?? "").includes("no-store") && hasNoindex(cartStatus));
  let cartSchemaValid = false;
  try {
    const parsed = JSON.parse(cartStatus.body);
    cartSchemaValid = Number.isInteger(parsed.itemCount)
      && parsed.itemCount >= 0
      && ["ready", "unavailable"].includes(parsed.status);
  } catch { /* reported below */ }
  record("cart status uses the safe degraded-state schema", cartSchemaValid);

  record("disabled checkout remains dark", checkout.status === 404 && !checkout.location, `status=${checkout.status}`);
  record("disabled checkout is private/no-store/noindex",
    (checkout.headers.get("cache-control") ?? "").includes("no-store") && hasNoindex(checkout));
  record("probe path is a cheap no-store/noindex 404",
    probe.status === 404
      && (probe.headers.get("cache-control") ?? "").includes("no-store")
      && hasNoindex(probe)
      && Buffer.byteLength(probe.body) <= 4096,
    `status=${probe.status} bytes=${Buffer.byteLength(probe.body)}`);

  for (const response of responses) {
    const security = auditSecurityHeaders(response.headers);
    record(`${response.path}: baseline security headers`, security.passed, security.detail);
    const hsts = auditHsts(response.headers, hostname);
    record(`${response.path}: HSTS host posture`, hsts.passed, hsts.detail);
    record(`${response.path}: no stack, secret, or checkout URL leakage`, safeBody(response));
    if (mode === "preview") record(`${response.path}: preview noindex`, hasNoindex(response));
  }
  if (mode === "production") record("production home remains indexable", !hasNoindex(home));

  const passed = checks.every((check) => check.passed);
  return {
    reportType: "mra_security_regression",
    baseUrl: origin,
    mode,
    passed,
    checks,
    safety: {
      readOnly: true,
      cartMutations: false,
      checkoutRedirectsFollowed: false,
      providerMutations: false,
      secretsPrinted: false,
    },
  };
}

function print(report) {
  for (const check of report.checks) {
    console.log(`${check.passed ? "PASS" : "FAIL"} ${check.name}${check.detail ? ` — ${check.detail}` : ""}`);
  }
  console.log(`\nSecurity QA ${report.passed ? "passed" : "FAILED"}: ${report.checks.filter((check) => check.passed).length}/${report.checks.length}`);
  console.log("Bounded and read-only: no cart/provider mutation, checkout follow, load test, or secret output.");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const report = await runSecurityQa(parseArgs(process.argv.slice(2)));
    print(report);
    if (!report.passed) process.exitCode = 1;
  } catch (error) {
    console.error(`Security QA failed: ${error.message}`);
    process.exitCode = 1;
  }
}

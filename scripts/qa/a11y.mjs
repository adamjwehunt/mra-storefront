#!/usr/bin/env node
// Bounded automated accessibility audit using system Chrome + axe-core.
//
// Covers core public routes at desktop/mobile sizes and representative
// interactive states. It does not mutate Shopify, populate a real cart, submit
// forms, follow checkout, or replace manual keyboard/screen-reader review.
import { createRequire } from "node:module";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const require = createRequire(import.meta.url);
const AXE_PATH = require.resolve("axe-core/axe.min.js");
const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
export const DEFAULT_BASE_URL = "https://marisariveraart.com";

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 900 },
];

function parseArgs(argv) {
  const options = { baseUrl: DEFAULT_BASE_URL, json: false };
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === "--base-url") options.baseUrl = argv[++index] || "";
    else if (argv[index] === "--json") options.json = true;
    else throw new Error(`Unknown option: ${argv[index]}`);
  }
  if (!/^https?:\/\//.test(options.baseUrl)) throw new Error("--base-url must be an http(s) URL.");
  return options;
}

export function discoverRepresentativePaths({ sitemap, home, shop }) {
  const product = sitemap.match(/<loc>https?:\/\/[^<]+(\/products\/[^<]+)<\/loc>/i)?.[1] ?? null;
  const artwork = home.match(/\bhref=["'](\/work\/[^"']+)["']/i)?.[1] ?? null;
  const filteredShop = shop.match(/\bhref=["'](\/shop\?tag=[^"']+)["']/i)?.[1]?.replace(/&amp;/g, "&") ?? null;
  return { product, artwork, filteredShop };
}

export function summarizeAxeResult({ route, state, viewport, result }) {
  return {
    route,
    state,
    viewport,
    violations: result.violations.map((violation) => ({
      id: violation.id,
      impact: violation.impact ?? "unknown",
      description: violation.description,
      helpUrl: violation.helpUrl,
      nodes: violation.nodes.length,
      targets: violation.nodes.slice(0, 5).map((node) => node.target.join(" ")),
    })),
    passes: result.passes.length,
    incomplete: result.incomplete.length,
  };
}

export function compareNavigationGeometry(before, after, tolerance = 0.1) {
  if (before.length !== after.length || before.length === 0) {
    return { passed: false, itemCount: after.length, maxCenterDelta: null, maxWidthDelta: null };
  }
  const centerDeltas = before.map((item, index) => Math.abs(after[index].center - item.center));
  const widthDeltas = before.map((item, index) => Math.abs(after[index].width - item.width));
  const maxCenterDelta = Math.max(...centerDeltas);
  const maxWidthDelta = Math.max(...widthDeltas);
  return {
    passed: maxCenterDelta <= tolerance && maxWidthDelta <= tolerance,
    itemCount: after.length,
    maxCenterDelta,
    maxWidthDelta,
  };
}

async function publicText(baseUrl, path, fetcher = fetch) {
  const response = await fetcher(`${baseUrl}${path}`, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}`);
  return response.text();
}

async function auditPage(page, { baseUrl, route, state = "default", viewport, action }) {
  await page.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1 });
  const response = await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle2", timeout: 60_000 });
  const status = response?.status() ?? 0;
  const expectsNotFound = route === "/qa-a11y-not-found";
  if (expectsNotFound ? status !== 404 : status < 200 || status >= 400) {
    throw new Error(`${route} returned unexpected HTTP ${status}`);
  }
  if (action) await action(page);
  await page.addScriptTag({ path: AXE_PATH });
  const result = await page.evaluate(async () => globalThis.axe.run(document, {
    resultTypes: ["violations", "passes", "incomplete"],
  }));
  return summarizeAxeResult({ route, state, viewport: viewport.name, result });
}

async function auditHydratedCartGeometry(browser, { baseUrl, viewport }) {
  const page = await browser.newPage();
  let releaseCartResponse;
  const cartResponseGate = new Promise((resolve) => { releaseCartResponse = resolve; });
  try {
    await page.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1 });
    await page.setRequestInterception(true);
    page.on("request", async (request) => {
      if (new URL(request.url()).pathname === "/api/cart-status") {
        await cartResponseGate;
        await request.respond({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ itemCount: 12, total: "$240", status: "ready" }),
        });
        return;
      }
      await request.continue();
    });
    await page.goto(`${baseUrl}/shop`, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await page.waitForSelector('.cart-status[aria-label="Cart status loading"]');
    const measure = () => page.$$eval(".desktop-nav > a", (items) => items.map((item) => {
      const rect = item.getBoundingClientRect();
      return { center: rect.left + rect.width / 2, width: rect.width };
    }));
    const before = await measure();
    releaseCartResponse();
    await page.waitForFunction(() => document.querySelector(".cart-status")?.getAttribute("aria-label")?.startsWith("Cart, 12 items"));
    const after = await measure();
    return { viewport: viewport.name, ...compareNavigationGeometry(before, after) };
  } finally {
    releaseCartResponse?.();
    await page.close();
  }
}

export async function runA11yAudit({
  baseUrl = DEFAULT_BASE_URL,
  executablePath = CHROME,
  fetcher = fetch,
} = {}) {
  const origin = baseUrl.replace(/\/$/, "");
  const [sitemap, home, shop] = await Promise.all([
    publicText(origin, "/sitemap.xml", fetcher),
    publicText(origin, "/", fetcher),
    publicText(origin, "/shop", fetcher),
  ]);
  const discovered = discoverRepresentativePaths({ sitemap, home, shop });
  const routes = [
    "/",
    "/shop",
    "/prints",
    discovered.product,
    "/cart",
    "/about",
    "/contact",
    "/qa-a11y-not-found",
  ].filter(Boolean);
  const profile = await mkdtemp(join(tmpdir(), "mra-a11y-"));
  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    userDataDir: profile,
    args: [
      "--no-sandbox",
      "--disable-extensions",
      "--disable-features=Translate",
      "--no-first-run",
      "--no-default-browser-check",
    ],
  });

  try {
    const audits = [];
    for (const viewport of VIEWPORTS) {
      for (const route of routes) {
        const page = await browser.newPage();
        try {
          audits.push(await auditPage(page, { baseUrl: origin, route, viewport }));
        } finally {
          await page.close();
        }
      }
    }

    const desktop = VIEWPORTS[1];
    const interactionCases = [
      discovered.artwork && {
        route: discovered.artwork,
        state: "artwork-viewer",
      },
      discovered.product && {
        route: discovered.product,
        state: "product-gallery-next",
        action: async (page) => {
          const next = await page.$('button[aria-label="Next image"]:not([disabled])');
          if (next) {
            await next.click();
            await page.waitForFunction(() => document.querySelector('[aria-label="Product image gallery"]')?.getAttribute("aria-busy") === "false");
          }
        },
      },
      {
        route: discovered.filteredShop ?? "/shop?tag=qa-a11y-no-match",
        state: "active-shop-filter",
      },
      {
        route: "/prints",
        state: "load-more",
        action: async (page) => {
          const button = await page.$('button[aria-label="Load more products"]');
          if (button) {
            await button.click();
            await page.waitForFunction(() => !document.querySelector('button[aria-label="Load more products"]')?.hasAttribute("disabled"));
          }
        },
      },
    ].filter(Boolean);

    for (const testCase of interactionCases) {
      const page = await browser.newPage();
      try {
        audits.push(await auditPage(page, { baseUrl: origin, viewport: desktop, ...testCase }));
      } finally {
        await page.close();
      }
    }

    const cartHydrationGeometry = [];
    for (const viewport of VIEWPORTS) {
      cartHydrationGeometry.push(await auditHydratedCartGeometry(browser, { baseUrl: origin, viewport }));
    }
    const violations = audits.reduce((sum, audit) => sum + audit.violations.length, 0);
    const geometryPassed = cartHydrationGeometry.every((result) => result.passed);
    return {
      reportType: "mra_automated_accessibility_audit",
      baseUrl: origin,
      passed: violations === 0 && geometryPassed,
      summary: {
        audits: audits.length,
        routes: routes.length,
        interactionStates: interactionCases.length,
        violations,
        cartHydrationGeometryPassed: geometryPassed,
      },
      discovered,
      audits,
      cartHydrationGeometry,
      coverage: {
        emptyCart: true,
        populatedCart: false,
        populatedCartReason: "Real cart population would mutate Shopify Storefront cart state; component tests cover populated-cart semantics.",
        manualReviewStillRequired: true,
      },
      safety: {
        providerMutations: false,
        cartMutations: false,
        checkoutFollowed: false,
        formsSubmitted: false,
        secretsPrinted: false,
      },
    };
  } finally {
    await browser.close();
    await rm(profile, { recursive: true, force: true });
  }
}

export function formatA11yAudit(report) {
  const lines = [
    `Automated accessibility audit — ${report.baseUrl}`,
    `Audits: ${report.summary.audits}; routes: ${report.summary.routes}; interaction states: ${report.summary.interactionStates}`,
    `Violations: ${report.summary.violations}`,
    `Cart 0→12 hydration geometry: ${report.summary.cartHydrationGeometryPassed ? "stable" : "shifted"} (${report.cartHydrationGeometry.map((result) => `${result.viewport} center Δ${result.maxCenterDelta?.toFixed(3) ?? "n/a"}px width Δ${result.maxWidthDelta?.toFixed(3) ?? "n/a"}px`).join("; ")})`,
    "",
  ];
  for (const audit of report.audits.filter((item) => item.violations.length > 0)) {
    lines.push(`${audit.viewport} ${audit.route} (${audit.state})`);
    for (const violation of audit.violations) {
      lines.push(`- ${violation.impact} ${violation.id}: ${violation.nodes} node(s); ${violation.targets.join(", ")}`);
    }
  }
  lines.push(report.passed ? "PASS: axe-core found no violations." : "FAIL: axe-core violations require review.");
  lines.push("Automated testing does not replace manual keyboard, zoom, contrast, or screen-reader review.");
  lines.push("No cart/provider mutation, checkout navigation, or form submission occurred.");
  return lines.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const report = await runA11yAudit(options);
    console.log(options.json ? JSON.stringify(report, null, 2) : formatA11yAudit(report));
    if (!report.passed) process.exitCode = 1;
  } catch (error) {
    console.error(`Accessibility audit failed: ${error.message}`);
    process.exitCode = 1;
  }
}

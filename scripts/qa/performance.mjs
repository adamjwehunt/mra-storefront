#!/usr/bin/env node
// Lab performance checks against a deployed environment, from the server HTML.
//
//   pnpm qa:performance --base-url https://marisariveraart.com
//
// LAB, NOT LIGHTHOUSE. This asserts the server-HTML signals behind the metrics
// PageSpeed measures — LCP image priority, responsive source selection, image
// byte budget — which are reproducible from a fetch. It does NOT reproduce
// CLS/LCP timing, which need a throttled browser (call out, don't fabricate).
import { extractImageCandidates, chooseCandidate } from "./image-delivery-audit.mjs";

// Per-route byte budgets (KiB) for the images a DPR-2 mobile browser downloads.
// Generous ceilings that catch a regression (e.g. the loader breaking), not
// tight targets. Measured baselines were well under these.
const ROUTES = [
  { path: "/", budgetKiB: 1400, expectHighPriority: 1 },
  { path: "/shop", budgetKiB: 4000, expectHighPriority: 0 }, // product tiles are all lazy; LCP is a Shopify img without our priority
  { path: "/products/autumn-cat-art-print-fall-leaves-cozy-home-decor", budgetKiB: 700, expectHighPriority: 1 },
  { path: "/about", budgetKiB: 400, expectHighPriority: 1 },
];

function parseArgs(argv) {
  const options = { baseUrl: "", viewport: 390, dpr: 2 };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--base-url") options.baseUrl = argv[++i] || "";
    else if (argv[i] === "--viewport") options.viewport = Number(argv[++i]) || 390;
    else if (argv[i] === "--dpr") options.dpr = Number(argv[++i]) || 2;
    else throw new Error(`Unknown option: ${argv[i]}`);
  }
  if (!/^https?:\/\//.test(options.baseUrl)) throw new Error("--base-url must be an http(s) URL.");
  return options;
}

const imgTags = (html) => html.match(/<img\b[^>]*>/gi) ?? [];
const attr = (tag, name) => tag.match(new RegExp(`\\b${name}="([^"]*)"`, "i"))?.[1] ?? null;

export async function runPerformanceChecks({ baseUrl, viewport, dpr, fetcher = fetch }) {
  const origin = baseUrl.replace(/\/$/, "");
  const checks = [];
  const record = (name, passed, detail = "") => checks.push({ name, passed, detail });

  for (const route of ROUTES) {
    const response = await fetcher(`${origin}${route.path}`, { signal: AbortSignal.timeout(30000) });
    const html = await response.text();
    const tags = imgTags(html);
    const label = route.path === "/" ? "/ (home)" : route.path.split("/").slice(0, 2).join("/");

    // 1. Exactly the expected count of high-priority images (the LCP), no more.
    const highPriority = tags.filter((t) => (attr(t, "fetchpriority") ?? attr(t, "fetchPriority")) === "high").length;
    record(`${label}: ${route.expectHighPriority} high-priority image`, highPriority === route.expectHighPriority, `found ${highPriority}`);

    // 2. The LCP image (first high-priority, or first eager) must not be lazy.
    const lcpTag = tags.find((t) => (attr(t, "fetchpriority") ?? attr(t, "fetchPriority")) === "high") ?? tags[0];
    if (lcpTag) {
      const lazy = attr(lcpTag, "loading") === "lazy";
      record(`${label}: LCP image is not lazy`, !lazy || route.expectHighPriority === 0, lazy ? "loading=lazy" : "eager");
    }

    // 3. Responsive selection: no chosen source more than one step above need.
    //    Flags an image whose selected width is >1.8x the rendered device px.
    const oversized = [];
    for (const image of extractImageCandidates(html)) {
      if (image.candidates.length < 2) continue;
      const chosen = chooseCandidate(image, viewport, dpr);
      const needed = Math.round((image.sizes ? viewportWidth(image.sizes, viewport) : viewport) * dpr);
      if (chosen && chosen.width > needed * 1.8) oversized.push(`${chosen.url.split("/").pop()} ${chosen.width}w for ~${needed}px`);
    }
    record(`${label}: no image >1.8x its rendered need`, oversized.length === 0, oversized.slice(0, 2).join("; "));

    // 4. Image byte budget (what a DPR-2 mobile browser downloads).
    const chosenUrls = new Set();
    for (const image of extractImageCandidates(html)) {
      const chosen = chooseCandidate(image, viewport, dpr);
      if (chosen) chosenUrls.add(chosen.url.startsWith("http") ? chosen.url : `${origin}${chosen.url}`);
    }
    let bytes = 0;
    let broken = 0;
    for (const url of [...chosenUrls].slice(0, 20)) {
      try {
        const img = await fetcher(url, { headers: { Accept: "image/avif,image/webp,image/*,*/*" }, signal: AbortSignal.timeout(30000) });
        if (!img.ok) broken += 1;
        else bytes += (await img.arrayBuffer()).byteLength;
      } catch {
        broken += 1;
      }
    }
    record(`${label}: image bytes within budget`, bytes / 1024 <= route.budgetKiB, `${Math.round(bytes / 1024)} KiB / ${route.budgetKiB}`);
    record(`${label}: no broken images`, broken === 0, `${broken} broken`);
  }

  const passed = checks.every((c) => c.passed);
  return { baseUrl: origin, viewport, dpr, passed, checks };
}

function viewportWidth(sizes, viewport) {
  // Reuse the audit's resolver via a light re-parse: last clause, vw/px/calc.
  const clauses = sizes.split(",").map((c) => c.trim());
  for (const clause of clauses) {
    const media = clause.match(/^\(max-width:\s*(\d+)px\)\s*(.+)$/i);
    if (media) { if (viewport <= Number(media[1])) return px(media[2], viewport); continue; }
    if (!clause.startsWith("(")) return px(clause, viewport);
  }
  return viewport;
}
function px(value, viewport) {
  const vw = value.match(/(\d+(?:\.\d+)?)vw/);
  if (vw) return (viewport * Number(vw[1])) / 100;
  const p = value.match(/(\d+(?:\.\d+)?)px/);
  return p ? Number(p[1]) : viewport;
}

function print(report) {
  console.log(`Lab performance — ${report.baseUrl}  viewport=${report.viewport}px dpr=${report.dpr}\n`);
  for (const c of report.checks) console.log(`${c.passed ? "PASS" : "FAIL"} ${c.name}${c.detail ? ` — ${c.detail}` : ""}`);
  console.log(`\nLab performance ${report.passed ? "passed" : "FAILED"}: ${report.checks.filter((c) => c.passed).length}/${report.checks.length}`);
  console.log("Lab only: server-HTML signals, not throttled CLS/LCP timing. Confirm scores with PageSpeed Insights.");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const report = await runPerformanceChecks(parseArgs(process.argv.slice(2)));
    print(report);
    if (!report.passed) process.exitCode = 1;
  } catch (error) {
    console.error(`Performance check failed: ${error.message}`);
    process.exitCode = 1;
  }
}

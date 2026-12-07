#!/usr/bin/env node
// Reproduces PageSpeed-style CLS by driving the system Chrome through the
// DevTools Protocol with Lighthouse-comparable CPU + network throttling and a
// cold cache. DEV-ONLY: puppeteer-core is a devDependency and uses the installed
// Chrome (no bundled Chromium); nothing here enters the production bundle.
//
//   node scripts/qa/cls-trace.mjs --url https://marisariveraart.com/ --samples 5
//   node scripts/qa/cls-trace.mjs --url ... --width 1350 --height 940 --cpu 4 --json
//
// It injects a layout-shift observer BEFORE any page script, captures every
// shift with its sources (node, prev/current rect), and samples the geometry of
// layout-critical elements over time. Prints the largest shift and what moved.
import puppeteer from "puppeteer-core";

const CHROME = process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

function parseArgs(argv) {
  const o = { url: "https://marisariveraart.com/", samples: 5, width: 1350, height: 940, cpu: 4, dpr: 1, json: false, geometry: false, maxMedian: null, maxShift: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--url") o.url = argv[++i];
    else if (a === "--samples") o.samples = Number(argv[++i]) || 5;
    else if (a === "--width") o.width = Number(argv[++i]);
    else if (a === "--height") o.height = Number(argv[++i]);
    else if (a === "--cpu") o.cpu = Number(argv[++i]);
    else if (a === "--dpr") o.dpr = Number(argv[++i]);
    else if (a === "--geometry") o.geometry = true;
    else if (a === "--json") o.json = true;
    // Gate: fail the process if the median CLS / largest single shift exceed these.
    else if (a === "--max-median") o.maxMedian = Number(argv[++i]);
    else if (a === "--max-shift") o.maxShift = Number(argv[++i]);
    else throw new Error(`Unknown option: ${a}`);
  }
  return o;
}

// Runs in the page BEFORE app scripts. Records shifts + optional geometry timeline.
function instrumentation(captureGeometry) {
  window.__cls = { shifts: [], total: 0 };
  const nodeName = (n) => {
    if (!n || !n.tagName) return "?";
    const cls = (n.getAttribute && n.getAttribute("class")) || "";
    return n.tagName.toLowerCase() + (cls ? "." + cls.split(/\s+/).slice(0, 2).join(".") : "");
  };
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.hadRecentInput) continue;
      window.__cls.total += e.value;
      window.__cls.shifts.push({
        value: +e.value.toFixed(4),
        startTime: Math.round(e.startTime),
        sources: (e.sources || []).map((s) => ({
          node: nodeName(s.node),
          prev: s.previousRect ? { y: Math.round(s.previousRect.y), h: Math.round(s.previousRect.height) } : null,
          curr: s.currentRect ? { y: Math.round(s.currentRect.y), h: Math.round(s.currentRect.height) } : null,
        })),
      });
    }
  }).observe({ type: "layout-shift", buffered: true });

  if (captureGeometry) {
    window.__geo = [];
    const sel = [".site-header", ".site-masthead", ".wordmark--masthead", ".wordmark--masthead img", "main", ".portfolio-grid", ".site-footer"];
    const snap = (label) => {
      const row = { label, t: Math.round(performance.now()) };
      for (const s of sel) { const el = document.querySelector(s); const b = el && el.getBoundingClientRect(); row[s] = b ? { y: Math.round(b.y), h: Math.round(b.height) } : null; }
      window.__geo.push(row);
    };
    for (const ms of [0, 100, 250, 500, 1000, 2000, 3500]) setTimeout(() => snap(`t+${ms}`), ms);
    document.addEventListener("DOMContentLoaded", () => snap("DCL"));
  }
}

async function sample(browser, opts) {
  const page = await browser.newPage();
  const client = await page.target().createCDPSession();
  await client.send("Network.enable");
  await client.send("Network.clearBrowserCache");
  await client.send("Network.setCacheDisabled", { cacheDisabled: true });
  // Lighthouse-comparable: 4x CPU slowdown + Slow 4G.
  await client.send("Emulation.setCPUThrottlingRate", { rate: opts.cpu });
  await client.send("Network.emulateNetworkConditions", {
    offline: false, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8, latency: 150,
  });
  await page.setViewport({ width: opts.width, height: opts.height, deviceScaleFactor: opts.dpr });
  await page.evaluateOnNewDocument(instrumentation, opts.geometry);

  await page.goto(opts.url, { waitUntil: "networkidle0", timeout: 60000 });
  await new Promise((r) => setTimeout(r, 1500));
  const result = await page.evaluate(() => ({ cls: window.__cls, geo: window.__geo || null }));
  await page.close();
  return result;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { mkdtempSync } = await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const profile = mkdtempSync(join(tmpdir(), "cls-chrome-"));
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    userDataDir: profile,
    args: ["--no-sandbox", "--disable-extensions", "--disable-features=Translate", "--no-first-run", "--no-default-browser-check"],
  });
  try {
    const runs = [];
    for (let i = 0; i < opts.samples; i += 1) runs.push(await sample(browser, opts));
    const totals = runs.map((r) => +r.cls.total.toFixed(4)).sort((a, b) => a - b);
    const median = totals[Math.floor(totals.length / 2)];
    const worst = totals[totals.length - 1];
    const allShifts = runs.flatMap((r) => r.cls.shifts);
    const largest = allShifts.sort((a, b) => b.value - a.value)[0] ?? null;

    const report = {
      url: opts.url, viewport: `${opts.width}x${opts.height}`, dpr: opts.dpr, cpuThrottle: `${opts.cpu}x`,
      network: "Slow 4G (1.6Mbps/150ms)", cacheDisabled: true, samples: opts.samples,
      clsPerSample: totals, median, worst, largestShift: largest,
      geometry: opts.geometry ? runs[0].geo : undefined,
    };
    if (opts.json) console.log(JSON.stringify(report, null, 2));
    else print(report);

    // Gate mode: report is authoritative only if throttling was actually applied.
    const failures = [];
    if (opts.maxMedian != null && median > opts.maxMedian) failures.push(`median CLS ${median} > ${opts.maxMedian}`);
    if (opts.maxShift != null && largest && largest.value > opts.maxShift) failures.push(`largest shift ${largest.value} > ${opts.maxShift}`);
    if (failures.length) {
      console.error(`\nCLS gate FAILED: ${failures.join("; ")}`);
      process.exitCode = 1;
    } else if (opts.maxMedian != null || opts.maxShift != null) {
      console.log(`\nCLS gate passed (throttled: ${opts.cpu}x CPU, Slow 4G, cold cache).`);
    }
  } finally {
    await browser.close();
  }
}

function print(r) {
  console.log(`Throttled CLS — ${r.url}`);
  console.log(`  viewport=${r.viewport} dpr=${r.dpr} cpu=${r.cpuThrottle} net=${r.network} cache=disabled samples=${r.samples}\n`);
  console.log(`  CLS per sample: ${r.clsPerSample.join(", ")}`);
  console.log(`  median=${r.median}  worst=${r.worst}`);
  if (r.largestShift) {
    console.log(`\n  Largest single shift: value=${r.largestShift.value} at ${r.largestShift.startTime}ms`);
    for (const s of r.largestShift.sources) console.log(`    ${s.node}: y ${s.prev?.y}→${s.curr?.y} h ${s.prev?.h}→${s.curr?.h}`);
  }
  if (r.geometry) {
    console.log("\n  Geometry timeline (y / h):");
    for (const row of r.geometry) {
      const cells = Object.entries(row).filter(([k]) => k !== "label" && k !== "t").map(([k, v]) => `${k.replace(/^\./, "")}=${v ? v.y + "/" + v.h : "—"}`);
      console.log(`    ${row.label.padEnd(6)} ${cells.join("  ")}`);
    }
  }
}

main().catch((e) => { console.error(`CLS trace failed: ${e.message}`); process.exitCode = 1; });

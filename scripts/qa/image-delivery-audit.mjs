#!/usr/bin/env node
// Measures the image bytes a browser would actually download for a page, by
// resolving each srcset the way a browser does for a given viewport and DPR.
//
//   pnpm qa:image-delivery --base-url https://marisariveraart.com
//   pnpm qa:image-delivery --base-url https://marisariveraart.com --viewport 375 --dpr 2
//
// Why not just sum every image on the page: a srcset offers many candidates and
// the browser downloads exactly one per element. Summing all of them overstates
// the cost by an order of magnitude; summing the smallest understates it.
//
// Bounded and sequential — one request per distinct chosen URL, deduplicated.
const DEFAULT_ROUTES = ["/", "/shop", "/products/autumn-cat-art-print-fall-leaves-cozy-home-decor", "/about", "/work"];

function parseArgs(argv) {
  const options = { baseUrl: "", viewport: 1280, dpr: 2, routes: DEFAULT_ROUTES, json: false, maxImages: 40 };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--base-url") options.baseUrl = argv[++i] || "";
    else if (argv[i] === "--viewport") options.viewport = Number(argv[++i]) || 1280;
    else if (argv[i] === "--dpr") options.dpr = Number(argv[++i]) || 2;
    else if (argv[i] === "--routes") options.routes = (argv[++i] || "").split(",").filter(Boolean);
    else if (argv[i] === "--max-images") options.maxImages = Number(argv[++i]) || 40;
    else if (argv[i] === "--json") options.json = true;
    else throw new Error(`Unknown option: ${argv[i]}`);
  }
  if (!/^https?:\/\//.test(options.baseUrl)) throw new Error("--base-url must be an http(s) URL.");
  return options;
}

const decode = (value) => value.replace(/&amp;/g, "&").replace(/&#x27;/g, "'").replace(/&quot;/g, '"');

/** Pure: every `<img>`'s srcset/src on a page, in document order. */
export function extractImageCandidates(html) {
  const images = [];
  for (const tag of html.match(/<img\b[^>]*>/gi) ?? []) {
    const srcset = tag.match(/\bsrcset="([^"]+)"/i)?.[1];
    const src = tag.match(/\bsrc="([^"]+)"/i)?.[1];
    const sizes = tag.match(/\bsizes="([^"]+)"/i)?.[1];
    if (srcset) {
      const candidates = srcset
        .split(",")
        .map((entry) => entry.trim().split(/\s+/))
        .filter((parts) => parts.length === 2 && /^\d+w$/.test(parts[1]))
        .map(([url, descriptor]) => ({ url: decode(url), width: Number.parseInt(descriptor, 10) }));
      if (candidates.length) {
        images.push({ candidates: candidates.sort((a, b) => a.width - b.width), sizes: sizes ? decode(sizes) : null });
        continue;
      }
    }
    if (src) images.push({ candidates: [{ url: decode(src), width: Number.POSITIVE_INFINITY }], sizes: null });
  }
  return images;
}

/**
 * Pure: resolve a `sizes` attribute to a CSS pixel width. Handles the two forms
 * this site uses — `100vw`, and a media-query list ending in a bare fallback.
 * Anything unparseable falls back to the full viewport, which is the
 * conservative (larger) assumption.
 */
export function resolveSizeWidth(sizes, viewport) {
  if (!sizes) return viewport;
  const clauses = sizes.split(",").map((clause) => clause.trim());
  for (const clause of clauses) {
    const media = clause.match(/^\(max-width:\s*(\d+)px\)\s*(.+)$/i);
    if (media) {
      if (viewport <= Number(media[1])) return cssLengthToPx(media[2], viewport);
      continue;
    }
    if (!clause.startsWith("(")) return cssLengthToPx(clause, viewport);
  }
  return viewport;
}

function cssLengthToPx(value, viewport) {
  const vw = value.match(/(\d+(?:\.\d+)?)vw/);
  if (value.startsWith("calc(") && vw) return (viewport * Number(vw[1])) / 100; // calc(100vw - Xrem): ignore the subtrahend, stay conservative
  if (vw) return (viewport * Number(vw[1])) / 100;
  const px = value.match(/(\d+(?:\.\d+)?)px/);
  if (px) return Number(px[1]);
  return viewport;
}

/** Pure: the candidate a browser picks — smallest that covers width x DPR. */
export function chooseCandidate(image, viewport, dpr) {
  const needed = resolveSizeWidth(image.sizes, viewport) * dpr;
  return image.candidates.find((candidate) => candidate.width >= needed) ?? image.candidates[image.candidates.length - 1];
}

export async function auditImageDelivery({ baseUrl, viewport, dpr, routes, maxImages, fetcher = fetch }) {
  const origin = baseUrl.replace(/\/$/, "");
  const results = [];

  for (const route of routes) {
    const response = await fetcher(`${origin}${route}`, { signal: AbortSignal.timeout(30000) });
    const html = await response.text();
    const chosen = new Map();
    for (const image of extractImageCandidates(html)) {
      const candidate = chooseCandidate(image, viewport, dpr);
      if (!candidate) continue;
      const url = candidate.url.startsWith("http") ? candidate.url : `${origin}${candidate.url}`;
      if (!chosen.has(url)) chosen.set(url, candidate.width);
    }

    let bytes = 0;
    const measured = [];
    for (const [url] of [...chosen].slice(0, maxImages)) {
      try {
        const image = await fetcher(url, { signal: AbortSignal.timeout(30000) });
        const buffer = await image.arrayBuffer();
        bytes += buffer.byteLength;
        measured.push({ url, bytes: buffer.byteLength, type: image.headers.get("content-type") ?? "" });
      } catch {
        // A single unreachable asset must not abort the audit.
      }
    }
    measured.sort((a, b) => b.bytes - a.bytes);
    results.push({ route, status: response.status, distinctImages: chosen.size, measuredImages: measured.length, totalBytes: bytes, largest: measured.slice(0, 3) });
  }

  return { baseUrl: origin, viewport, dpr, totalBytes: results.reduce((sum, r) => sum + r.totalBytes, 0), results };
}

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;

function print(report) {
  console.log(`Image delivery — ${report.baseUrl}  viewport=${report.viewport}px dpr=${report.dpr}\n`);
  console.log("  route                                                imgs   downloaded   largest single");
  for (const r of report.results) {
    console.log(`  ${r.route.padEnd(52)} ${String(r.distinctImages).padStart(4)}   ${kb(r.totalBytes).padStart(10)}   ${kb(r.largest[0]?.bytes ?? 0)}`);
  }
  console.log(`\n  total across routes: ${kb(report.totalBytes)}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  try {
    const options = parseArgs(process.argv.slice(2));
    const report = await auditImageDelivery(options);
    if (options.json) console.log(JSON.stringify(report, null, 2));
    else print(report);
  } catch (error) {
    console.error(`Image delivery audit failed: ${error.message}`);
    process.exitCode = 1;
  }
}

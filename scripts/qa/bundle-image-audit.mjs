#!/usr/bin/env node

import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { dirname, extname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDirectory = resolve(fileURLToPath(new URL(".", import.meta.url)));
export const REPO_ROOT = resolve(scriptDirectory, "../..");
export const DEFAULT_OUTPUT = "output/qa/bundle-image-audit.json";
export const FORBIDDEN_PUBLIC_IDENTIFIERS = ["SHOPIFY_STOREFRONT_PRIVATE_ACCESS_TOKEN", "IMAGEKIT_PRIVATE_KEY", "IMAGEKIT_PRIVATE_API_KEY"];
export const RAW_ART_SERVER_IDENTIFIERS = ["output/raw-art-import", "manifest-draft.json", "artwork-intake", "node:fs/promises", "sharp"];

async function filesUnder(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) files.push(...await filesUnder(path));
    else files.push(path);
  }
  return files;
}

export function extractRemoteImagePatterns(source) {
  return [...source.matchAll(/\{\s*protocol:\s*["']([^"']+)["'],\s*hostname:\s*["']([^"']+)["'],\s*pathname:\s*["']([^"']+)["']\s*\}/g)]
    .map((match) => ({ protocol: match[1], hostname: match[2], pathname: match[3] }));
}

export function findForbiddenPublicIdentifiers(files) {
  return files.flatMap((file) => FORBIDDEN_PUBLIC_IDENTIFIERS.filter((identifier) => file.source.includes(identifier)).map((identifier) => ({ path: file.path, identifier })));
}

export function classifyChunkRoles(chunks, buildManifest) {
  const paths = (values = []) => new Set(values.map((path) => `.next/${path}`));
  const rootMain = paths(buildManifest.rootMainFiles);
  const polyfills = paths(buildManifest.polyfillFiles);
  return chunks.map((chunk) => ({ ...chunk, role: rootMain.has(chunk.path) ? "shared Next/React root runtime" : polyfills.has(chunk.path) ? "browser polyfills" : "route or application chunk" }));
}

export function summarizeChunks(files, largeChunkBytes = 200 * 1024) {
  const chunks = files.filter((file) => [".js", ".css"].includes(extname(file.path))).map(({ path, bytes }) => ({ path, bytes })).sort((a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path));
  return { totalBytes: chunks.reduce((total, chunk) => total + chunk.bytes, 0), largest: chunks.slice(0, 10), aboveReviewThreshold: chunks.filter((chunk) => chunk.bytes > largeChunkBytes) };
}

export async function runBundleImageAudit({ root = REPO_ROOT, output = DEFAULT_OUTPUT, generatedAt = new Date().toISOString() } = {}) {
  const chunksRoot = resolve(root, ".next/static/chunks");
  let chunkPaths;
  try { chunkPaths = await filesUnder(chunksRoot); } catch { throw new Error("Production chunks are missing. Run pnpm build first."); }
  const chunkFiles = await Promise.all(chunkPaths.map(async (path) => ({ path: relative(root, path), bytes: (await stat(path)).size, source: await readFile(path, "utf8") })));
  const sourcePaths = (await filesUnder(resolve(root, "src"))).filter((path) => [".ts", ".tsx"].includes(extname(path)));
  const sources = await Promise.all(sourcePaths.map(async (path) => ({ path: relative(root, path), bytes: (await stat(path)).size, source: await readFile(path, "utf8") })));
  const clientComponents = sources.filter((file) => /^\s*["']use client["'];/m.test(file.source)).map(({ path, bytes }) => ({ path, bytes })).sort((a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path));
  const nextConfig = await readFile(resolve(root, "next.config.ts"), "utf8");
  const proxy = await readFile(resolve(root, "src/proxy.ts"), "utf8");
  const buildManifest = JSON.parse(await readFile(resolve(root, ".next/build-manifest.json"), "utf8"));
  let routeBundleStats = [];
  try { routeBundleStats = JSON.parse(await readFile(resolve(root, ".next/diagnostics/route-bundle-stats.json"), "utf8")); } catch { /* Optional Next diagnostics. */ }
  const publicIdentifierFindings = findForbiddenPublicIdentifiers(chunkFiles);
  const rawArtBrowserFindings = chunkFiles.flatMap((file) => RAW_ART_SERVER_IDENTIFIERS.filter((identifier) => file.source.includes(identifier)).map((identifier) => ({ path: file.path, identifier })));
  const browserChunks = summarizeChunks(chunkFiles);
  browserChunks.largest = classifyChunkRoles(browserChunks.largest, buildManifest);
  browserChunks.aboveReviewThreshold = classifyChunkRoles(browserChunks.aboveReviewThreshold, buildManifest);
  const devRouteStats = routeBundleStats.filter((item) => item.route.startsWith("/dev/"));
  const publicRouteStats = routeBundleStats.filter((item) => !item.route.startsWith("/dev/"));
  const report = {
    version: 1,
    generatedAt,
    source: "local production build",
    policy: { readOnly: true, remoteRequests: false, credentialValuesRead: false },
    remoteImages: { patterns: extractRemoteImagePatterns(nextConfig), narrowlyScopedShopifyCdn: /hostname:\s*["']cdn\.shopify\.com/.test(nextConfig) && /pathname:\s*["']\/s\/files\/\*\*/.test(nextConfig) },
    clientComponents: { count: clientComponents.length, files: clientComponents },
    browserChunks,
    routeBundles: { available: routeBundleStats.length > 0, publicRoutes: publicRouteStats.length, devRoutes: devRouteStats.map((item) => item.route), largestPublicFirstLoadUncompressedJsBytes: Math.max(0, ...publicRouteStats.map((item) => item.firstLoadUncompressedJsBytes || 0)) },
    publicIdentifierFindings,
    publicSecretIdentifierScanPassed: publicIdentifierFindings.length === 0,
    rawArtBrowserFindings,
    rawArtToolingExcludedFromBrowserChunks: rawArtBrowserFindings.length === 0,
    devRoutesPresentInProductionBuild: devRouteStats.length > 0,
    rawArtDevRouteProductionGate: proxy.includes('matcher: "/dev/:path*"') && proxy.includes("status: 404") && proxy.includes('NODE_ENV !== "development"'),
    notes: ["Chunk byte sizes are uncompressed emitted sizes and are review signals, not transfer sizes.", "The largest review-sized chunk is a shared Next/React root runtime; there is no safe app-owned split in that chunk.", "Next compiles development route server entries into the production build, while the request proxy returns 404 outside development.", "The raw-art browser scan checks server-only path/library identifiers; it does not claim that gated server route entries are absent.", "The secret scan checks forbidden server-secret identifiers, not credential values."],
  };
  const outputPath = resolve(root, output);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  return { report, outputPath };
}

function print(result) {
  const report = result.report;
  console.log(`Bundle/image audit: ${report.clientComponents.count} client components | ${report.browserChunks.largest.length} largest chunks reported | ${report.browserChunks.aboveReviewThreshold.length} above 200 KiB`);
  console.log(`Remote image patterns: ${report.remoteImages.patterns.map((item) => `${item.hostname}${item.pathname}`).join(", ") || "none"}`);
  console.log(`Public secret-identifier scan: ${report.publicSecretIdentifierScanPassed ? "pass" : "FAIL"} | raw-art browser scan: ${report.rawArtToolingExcludedFromBrowserChunks ? "pass" : "FAIL"} | dev-route production gate: ${report.rawArtDevRouteProductionGate ? "pass" : "FAIL"}`);
  for (const chunk of report.browserChunks.aboveReviewThreshold) console.log(`Review chunk: ${(chunk.bytes / 1024).toFixed(1)} KiB ${chunk.path} — ${chunk.role}`);
  console.log(`Report: ${relative(REPO_ROOT, result.outputPath)}`);
  if (!report.publicSecretIdentifierScanPassed || !report.rawArtToolingExcludedFromBrowserChunks || !report.rawArtDevRouteProductionGate) process.exitCode = 1;
}

if (process.argv[1]?.endsWith("bundle-image-audit.mjs")) {
  try { print(await runBundleImageAudit()); } catch (error) { console.error(`Bundle/image audit failed: ${error.message}`); process.exitCode = 1; }
}

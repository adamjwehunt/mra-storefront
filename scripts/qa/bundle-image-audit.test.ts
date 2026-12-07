import { describe, expect, it } from "vitest";
import { classifyChunkRoles, extractRemoteImagePatterns, findForbiddenPublicIdentifiers, summarizeChunks } from "./bundle-image-audit.mjs";

describe("bundle and image audit tooling", () => {
  it("extracts narrowly declared remote image patterns", () => {
    expect(extractRemoteImagePatterns(`remotePatterns: [{ protocol: "https", hostname: "cdn.shopify.com", pathname: "/s/files/**" }]`)).toEqual([{ protocol: "https", hostname: "cdn.shopify.com", pathname: "/s/files/**" }]);
  });

  it("finds server-secret identifiers without requiring credential values", () => {
    expect(findForbiddenPublicIdentifiers([{ path: "safe.js", source: "public" }, { path: "bad.js", source: "SHOPIFY_STOREFRONT_PRIVATE_ACCESS_TOKEN" }])).toEqual([{ path: "bad.js", identifier: "SHOPIFY_STOREFRONT_PRIVATE_ACCESS_TOKEN" }]);
  });

  it("sorts browser chunks and flags review-sized output", () => {
    expect(summarizeChunks([{ path: "small.js", bytes: 10, source: "" }, { path: "large.js", bytes: 300, source: "" }, { path: "map.txt", bytes: 900, source: "" }], 100)).toEqual({ totalBytes: 310, largest: [{ path: "large.js", bytes: 300 }, { path: "small.js", bytes: 10 }], aboveReviewThreshold: [{ path: "large.js", bytes: 300 }] });
  });

  it("attributes framework roots separately from app-owned split candidates", () => {
    expect(classifyChunkRoles([{ path: ".next/static/chunks/root.js", bytes: 227000 }, { path: ".next/static/chunks/page.js", bytes: 12000 }], { rootMainFiles: ["static/chunks/root.js"], polyfillFiles: [] })).toEqual([
      { path: ".next/static/chunks/root.js", bytes: 227000, role: "shared Next/React root runtime" },
      { path: ".next/static/chunks/page.js", bytes: 12000, role: "route or application chunk" },
    ]);
  });
});

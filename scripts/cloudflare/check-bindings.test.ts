import { describe, expect, it } from "vitest";
import { KV_CACHE_BINDING, REQUIRED_SECRET, SELF_REFERENCE_BINDING, checkCacheBindings, classifySecretNames, readWranglerConfig } from "./check-bindings.mjs";
import { readFileSync } from "node:fs";

describe("readWranglerConfig JSONC parsing", () => {
  it("tolerates // comments and trailing commas", () => {
    const jsonc = `{
      "name": "w",
      // a commented block:
      // "routes": [{ "pattern": "x" }]
      "vars": { "A": "1" },
    }`;
    expect(readWranglerConfig(jsonc)).toEqual({ name: "w", vars: { A: "1" } });
  });
});

describe("classifySecretNames", () => {
  it("detects the required binding and token-like names without exposing values", () => {
    expect(classifySecretNames([REQUIRED_SECRET])).toEqual({ hasRequired: true, tokenLikeCount: 0, total: 1 });
    expect(classifySecretNames(["shpat_0123456789abcdef"])).toMatchObject({ hasRequired: false, tokenLikeCount: 1 });
    expect(classifySecretNames([REQUIRED_SECRET, "shpss_abcdef0123456789"])).toMatchObject({ hasRequired: true, tokenLikeCount: 1 });
    expect(classifySecretNames([])).toMatchObject({ hasRequired: false, tokenLikeCount: 0, total: 0 });
  });
});

describe("wrangler configuration contract", () => {
  const config = readWranglerConfig(readFileSync("wrangler.jsonc", "utf8"));

  it("keeps preview and production on distinct workers", () => {
    expect(config.name).toBe("storefront-demo-preview");
    expect(config.env.production.name).toBe("storefront-demo");
    expect(config.name).not.toBe(config.env.production.name);
  });

  // LAUNCH STAGE gate. Preview is always noindexed. Production is noindexed
  // during the private rehearsal and flipped to "false" at the public launch
  // switch — changing this constant is the deliberate, reviewable launch step.
  const PRODUCTION_NOINDEX_STAGE = "false";

  it("noindexes preview and matches the declared production launch stage", () => {
    expect(config.vars.SITE_NOINDEX).toBe("true");
    expect(config.env.production.vars.SITE_NOINDEX).toBe(PRODUCTION_NOINDEX_STAGE);
  });

  it("requires the runtime token in both environments (no fixture fallback)", () => {
    expect(config.vars.CATALOG_SOURCE).toBe("shopify");
    expect(config.env.production.vars.CATALOG_SOURCE).toBe("shopify");
  });

  it("never puts the Storefront token in plaintext vars", () => {
    for (const vars of [config.vars, config.env.production.vars]) {
      expect(Object.keys(vars)).not.toContain(REQUIRED_SECRET);
    }
  });

  it("attaches the apex and www as custom domains, apex canonical", () => {
    const patterns = (config.env.production.routes ?? []).map((r: { pattern: string }) => r.pattern);
    expect(patterns).toContain("example.com");
    expect(patterns).toContain("www.example.com");
    expect(config.env.production.routes.every((r: { custom_domain: boolean }) => r.custom_domain)).toBe(true);
  });

  it("binds the incremental cache in both environments, never to a placeholder id", () => {
    for (const scope of [config, config.env.production]) {
      const bindings: { binding: string; id?: string }[] = scope.kv_namespaces ?? [];
      const kv = bindings.find((entry) => entry.binding === KV_CACHE_BINDING);
      expect(kv?.id).toBeTruthy();
      expect(kv?.id ?? "").not.toMatch(/^<.*>$/); // no placeholder ids committed
    }
  });
});

describe("cache bindings", () => {
  const config = readWranglerConfig(readFileSync("wrangler.jsonc", "utf8"));

  it("accepts the committed configuration for both environments", () => {
    expect(checkCacheBindings(config, "").problems).toEqual([]);
    expect(checkCacheBindings(config, "production").problems).toEqual([]);
  });

  it("gives each environment its own namespace, so a preview deploy cannot serve production renders", () => {
    const idFor = (scope: { kv_namespaces?: { binding: string; id: string }[] }) =>
      (scope.kv_namespaces ?? []).find((entry) => entry.binding === KV_CACHE_BINDING)?.id;
    expect(idFor(config)).not.toBe(idFor(config.env.production));
  });

  it("rejects a shared namespace", () => {
    const shared = structuredClone(config);
    shared.env.production.kv_namespaces[0].id = shared.kv_namespaces[0].id;
    expect(checkCacheBindings(shared, "production").problems).toEqual([
      expect.stringContaining("shared with another environment"),
    ]);
  });

  it("rejects a missing KV binding, because renders would silently stop persisting", () => {
    const unbound = structuredClone(config);
    delete unbound.env.production.kv_namespaces;
    expect(checkCacheBindings(unbound, "production").problems).toEqual([
      expect.stringContaining(KV_CACHE_BINDING),
    ]);
  });

  it("rejects a self-reference pointing at the wrong worker", () => {
    const crossed = structuredClone(config);
    crossed.env.production.services[0].service = "storefront-demo-preview";
    expect(checkCacheBindings(crossed, "production").problems).toEqual([
      expect.stringContaining("deploys \"storefront-demo\""),
    ]);
  });

  it("rejects a missing self-reference, because stale pages would never refresh", () => {
    const noQueue = structuredClone(config);
    delete noQueue.services;
    expect(checkCacheBindings(noQueue, "").problems).toEqual([
      expect.stringContaining(SELF_REFERENCE_BINDING),
    ]);
  });
});

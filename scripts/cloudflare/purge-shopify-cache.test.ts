import { describe, expect, it } from "vitest";
import { assertScopedKeys, CACHE_KEY_PREFIX, parseArgs, purgePrefix } from "./purge-shopify-cache.mjs";

describe("cache purge arguments", () => {
  it("requires a known environment", () => {
    expect(() => parseArgs([])).toThrow(/--env must be one of/);
    expect(() => parseArgs(["--env", "staging"])).toThrow(/--env must be one of/);
    expect(parseArgs(["--env", "production"]).env).toBe("production");
  });

  it("defaults to a dry run so a bare invocation never deletes", () => {
    expect(parseArgs(["--env", "production"]).confirm).toBe(false);
    expect(parseArgs(["--env", "production", "--confirm"]).confirm).toBe(true);
    // An explicit --dry-run after --confirm still wins, so a scripted safety flag holds.
    expect(parseArgs(["--env", "production", "--confirm", "--dry-run"]).confirm).toBe(false);
  });

  it("rejects unknown flags rather than silently ignoring them", () => {
    expect(() => parseArgs(["--env", "preview", "--all"])).toThrow(/Unknown option/);
  });
});

describe("purge scoping", () => {
  it("scopes to the incremental cache, and to one build when asked", () => {
    expect(purgePrefix()).toBe(`${CACHE_KEY_PREFIX}/`);
    expect(purgePrefix("abc123")).toBe(`${CACHE_KEY_PREFIX}/abc123/`);
  });

  it("refuses to delete any key outside the scoped prefix", () => {
    const prefix = purgePrefix();
    expect(() => assertScopedKeys([`${prefix}build/hash.cache`], prefix)).not.toThrow();
    expect(() => assertScopedKeys([`${prefix}build/hash.cache`, "some-other-binding/key"], prefix))
      .toThrow(/refusing to delete 1 key\(s\) outside/);
  });
});

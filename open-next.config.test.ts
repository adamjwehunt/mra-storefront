import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import config from "./open-next.config";

const source = readFileSync("open-next.config.ts", "utf8");

describe("OpenNext Cloudflare cache configuration", () => {
  // The adapter's default incremental cache is "dummy" — a silent no-op. With it
  // in place, ISR pages re-render on every request and every catalog read hits
  // Shopify, with no error to notice. This asserts we never fall back to it.
  it("overrides the no-op default incremental cache", () => {
    expect(config.default.override?.incrementalCache).not.toBe("dummy");
    expect(config.default.override?.incrementalCache).toBeTypeOf("function");
  });

  it("configures a revalidation queue, so an expired page is actually refreshed", () => {
    expect(config.default.override?.queue).not.toBe("dummy");
    expect(config.default.override?.queue).toBeTypeOf("function");
  });

  it("uses KV rather than a build-time-only or object-storage backend", () => {
    const imports = source.split("\n").filter((line) => line.startsWith("import "));
    expect(imports.some((line) => line.includes("incremental-cache/kv-incremental-cache"))).toBe(true);
    expect(imports.some((line) => /r2-incremental-cache|static-assets-incremental-cache/.test(line))).toBe(false);
  });
});

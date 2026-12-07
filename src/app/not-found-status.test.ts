import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// A route-level loading.tsx wraps the page in a Suspense boundary, so the 200
// shell streams before notFound() runs and unknown handles become soft 404s.
// Keep these segments free of loading boundaries (root, product, category).
describe("unknown product and category handles respond with a real 404", () => {
  for (const path of [
    "src/app/loading.tsx",
    "src/app/products/[handle]/loading.tsx",
    "src/app/shop/category/[handle]/loading.tsx",
    "src/app/shop/loading.tsx",
  ]) {
    it(`has no ${path}`, () => {
      expect(existsSync(resolve(process.cwd(), path))).toBe(false);
    });
  }

  it("keeps the shop grid loading shell inside a route group that excludes category routes", () => {
    expect(existsSync(resolve(process.cwd(), "src/app/shop/(browse)/loading.tsx"))).toBe(true);
  });
});

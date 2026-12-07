import { describe, expect, it } from "vitest";
import { mergedProductHandles, mergedProductPath } from "./merged-handles";

describe("mergedProductPath", () => {
  it("maps archived handles to their kept product, tolerating a trailing slash and case", () => {
    expect(mergedProductPath("/products/autumn-cat-art-print-poberry-on-falling-oak-leaves")).toBe("/products/autumn-cat-art-print-poberry-on-oak-leaves");
    expect(mergedProductPath("/products/cute-jackolantern-art-print-spooky-halloween-decor")).toBe("/products/cute-pumpkin-pattern-art-print-spooky-halloween-decor");
    expect(mergedProductPath("/products/Cozy-Cat-Art-Print-Cabin-Scene-Illustration/")).toBe("/products/cozy-cat-art-print-whimsical-cabin-scene");
  });

  it("ignores kept handles, other routes, prototype keys, and malformed encodings", () => {
    expect(mergedProductPath("/products/autumn-cat-art-print-poberry-on-oak-leaves")).toBeNull();
    expect(mergedProductPath("/shop")).toBeNull();
    expect(mergedProductPath("/products/constructor")).toBeNull();
    expect(mergedProductPath("/products/%E0%A4%A")).toBeNull();
  });

  it("never chains: no target is itself an archived handle", () => {
    expect(Object.keys(mergedProductHandles)).toHaveLength(12);
    for (const target of Object.values(mergedProductHandles)) expect(mergedProductHandles).not.toHaveProperty(target);
  });
});

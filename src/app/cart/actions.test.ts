import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("cart server actions module", () => {
  it("exports only async functions from its use-server boundary", async () => {
    const source = await readFile("src/app/cart/actions.ts", "utf8");
    expect(source).toMatch(/^"use server";/);
    expect(source).not.toMatch(/^export\s+(?:const|let|class|type|interface)\b/m);
    expect(source).not.toMatch(/^export\s+function\b/m);
    expect(source).toMatch(/^export\s+async\s+function\s+addCartLineAction/m);
  });
});

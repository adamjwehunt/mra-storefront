import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("cart client boundary", () => {
  it("does not place the private Storefront token name in client components", async () => {
    const files = ["src/components/product-detail-experience.tsx", "src/components/cart-contents.tsx", "src/components/cart-line-controls.tsx", "src/components/site-header-client.tsx"];
    const contents = await Promise.all(files.map((file) => readFile(file, "utf8")));
    const clientCode = contents.join("\n");
    expect(clientCode).not.toContain("SHOPIFY_STOREFRONT_PRIVATE_ACCESS_TOKEN");
    expect(clientCode).not.toContain("checkoutUrl");
  });
});

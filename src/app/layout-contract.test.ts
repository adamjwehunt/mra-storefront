import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("reference-matched responsive layout contract", () => {
  it("keeps the shop narrow and three-column through tablet while work becomes one column", async () => {
    const css = await readFile("src/app/globals.css", "utf8");
    expect(css).toContain(".shop-page { width: min(960px");
    expect(css).toContain(".home-work { width: calc(var(--viewport) - clamp(2.5rem, 7vw, 9rem))");
    expect(css).toContain('.portfolio-grid--gallery .art-tile[data-layout-slot="6"] { width: 100%; height: 37.5rem; }');
    const tablet = css.match(/@media \(max-width: 900px\) \{([^]*?)\n@media \(max-width: 700px\)/)?.[1] || "";
    expect(tablet).toContain(".portfolio-grid--gallery { display: grid; grid-template-columns: 1fr; gap: .25rem;");
    expect(tablet).toContain(".product-grid { grid-template-columns: repeat(3, minmax(0, 1fr));");
    expect(css).toMatch(/@media \(max-width: 700px\).*\.portfolio-grid--gallery \{ grid-template-columns: 1fr; \}/);
  });
});

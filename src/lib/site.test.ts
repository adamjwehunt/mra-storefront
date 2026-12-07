import { describe, expect, it } from "vitest";
import { descriptionExcerpt, jsonLd, plainTextFromHtml } from "./site";

describe("site metadata helpers", () => {
  it("creates a plain-text description excerpt", () => {
    expect(descriptionExcerpt("  One\n two  ", 20)).toBe("One two");
    expect(plainTextFromHtml("<p>One.</p><p>Two &amp; three.</p>")).toContain("One. Two & three.");
  });

  it("escapes JSON-LD markup delimiters", () => {
    expect(jsonLd({ name: "</script><script>alert(1)</script>" })).not.toContain("</script>");
  });
});

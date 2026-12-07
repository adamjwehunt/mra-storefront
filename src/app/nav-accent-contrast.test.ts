import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

// WCAG relative-luminance contrast, so a palette change that reintroduces a
// low-contrast active nav/filter colour fails in CI rather than in a PageSpeed
// audit weeks later. The original gold (#d3ad0a) was 2.15:1 on white.
function normalizeHex(hex: string) {
  const v = hex.replace("#", "");
  return v.length === 3 ? v.split("").map((c) => c + c).join("") : v;
}

function luminance(hex: string) {
  const v = normalizeHex(hex);
  const channel = (i: number) => {
    const c = parseInt(v.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

function contrast(a: string, b: string) {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

describe("active nav/filter contrast", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const navAccent = css.match(/--nav-accent:\s*(#[0-9a-f]{3,6})/i)?.[1];
  const paper = css.match(/--paper:\s*(#[0-9a-f]{3,6})/i)?.[1];

  it("defines the tokens", () => {
    expect(navAccent).toBeTruthy();
    expect(paper).toBeTruthy();
  });

  it("meets WCAG AA (4.5:1) for the active nav link and filter on paper", () => {
    // The active state is normal-size text, so AA is 4.5:1, not the 3:1 large threshold.
    expect(contrast(navAccent!, paper!)).toBeGreaterThanOrEqual(4.5);
  });

  it("sanity-checks the contrast helper against a known failing pair", () => {
    expect(contrast("#d3ad0a", "#ffffff")).toBeLessThan(3);
  });
});

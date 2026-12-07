import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { CRITICAL_CSS } from "./critical-css";

// The inlined critical CSS RESERVES masthead geometry at first paint. If it
// drifts from globals.css it would itself cause a shift when the full stylesheet
// applies. These assert the key reservations match the source of truth.
const globals = readFileSync("src/app/globals.css", "utf8").replace(/\s+/g, " ");
const critical = CRITICAL_CSS.replace(/\s+/g, " ");

describe("critical CSS reserves the masthead geometry", () => {
  it("is inlined in the document head", () => {
    const layout = readFileSync("src/app/layout.tsx", "utf8");
    expect(layout).toMatch(/<head>[\s\S]*CRITICAL_CSS[\s\S]*<\/head>/);
  });

  it("reserves the same masthead min-height as globals.css", () => {
    expect(critical).toContain("min-height:214px");
    expect(globals).toContain("min-height: 214px");
  });

  it("constrains the banner with the same aspect-ratio and width as globals.css", () => {
    // The banner ballooning to its 840px height attribute is the root cause; the
    // aspect-ratio + width:100%/height:auto pair is what prevents it.
    expect(critical).toContain("aspect-ratio:4 / 1");
    expect(critical).toContain("width:min(666px,58vw)");
    expect(critical).toContain(".wordmark--masthead img{width:100%;height:auto}");
    expect(globals).toContain("aspect-ratio: 4 / 1");
    expect(globals).toContain("width: min(666px, 58vw)");
  });

  it("carries the responsive masthead overrides so mobile stays stable too", () => {
    expect(critical).toContain("@media (max-width:900px)");
    expect(critical).toContain("max-width:900px){.site-masthead{min-height:0;padding:1rem 0}");
    expect(critical).toContain("@media (max-width:700px)");
  });

  it("includes the box-model resets the geometry depends on", () => {
    expect(critical).toContain("*{box-sizing:border-box}");
    expect(critical).toContain("body{margin:0}");
  });
});

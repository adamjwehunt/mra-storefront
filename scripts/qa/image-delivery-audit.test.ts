import { describe, expect, it } from "vitest";
import { chooseCandidate, extractImageCandidates, resolveSizeWidth } from "./image-delivery-audit.mjs";

describe("srcset extraction", () => {
  it("reads every candidate width from a srcset", () => {
    const html = `<img srcset="/a-400w.webp 400w, /a-800w.webp 800w" sizes="100vw" src="/a-800w.webp">`;
    const [image] = extractImageCandidates(html);
    expect(image.candidates).toEqual([
      { url: "/a-400w.webp", width: 400 },
      { url: "/a-800w.webp", width: 800 },
    ]);
    expect(image.sizes).toBe("100vw");
  });

  it("decodes HTML entities, so query strings stay usable", () => {
    const html = `<img srcset="https://cdn.shopify.com/x.jpg?v=1&amp;width=400 400w" sizes="100vw">`;
    expect(extractImageCandidates(html)[0].candidates[0].url).toBe("https://cdn.shopify.com/x.jpg?v=1&width=400");
  });

  it("falls back to src when there is no width-descriptor srcset", () => {
    const [image] = extractImageCandidates(`<img src="/logo.svg">`);
    expect(image.candidates[0].url).toBe("/logo.svg");
  });
});

describe("sizes resolution", () => {
  it("resolves viewport-relative widths", () => {
    expect(resolveSizeWidth("100vw", 375)).toBe(375);
    expect(resolveSizeWidth("25vw", 1280)).toBe(320);
  });

  it("picks the matching media clause, then the bare fallback", () => {
    const sizes = "(max-width: 700px) calc(100vw - 2.5rem), (max-width: 900px) 30vw, 25vw";
    expect(resolveSizeWidth(sizes, 375)).toBe(375); // first clause matches
    expect(resolveSizeWidth(sizes, 800)).toBe(240); // second clause: 30vw
    expect(resolveSizeWidth(sizes, 1280)).toBe(320); // fallback: 25vw
  });

  it("assumes the full viewport when sizes is absent or unparseable", () => {
    // Overstating the width is the safe direction: it can only overestimate cost.
    expect(resolveSizeWidth(null, 1024)).toBe(1024);
    expect(resolveSizeWidth("weird", 1024)).toBe(1024);
  });
});

describe("candidate choice", () => {
  const image = {
    candidates: [
      { url: "/a-400w.webp", width: 400 },
      { url: "/a-800w.webp", width: 800 },
      { url: "/a-1600w.webp", width: 1600 },
    ],
    sizes: "100vw",
  };

  it("takes the smallest candidate that covers width x DPR", () => {
    expect(chooseCandidate(image, 375, 1).url).toBe("/a-400w.webp");
    expect(chooseCandidate(image, 375, 2).url).toBe("/a-800w.webp"); // 750 needed
    expect(chooseCandidate(image, 800, 2).url).toBe("/a-1600w.webp");
  });

  it("uses the largest candidate rather than failing when none is big enough", () => {
    expect(chooseCandidate(image, 2000, 2).url).toBe("/a-1600w.webp");
  });
});

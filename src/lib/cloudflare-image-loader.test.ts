import { describe, expect, it } from "vitest";
import { approvedSourceDerivative, buildImageUrl } from "./cloudflare-image-loader";

const approved = "/images/portfolio/approved/artwork-1-1600w.webp";
const shopify = "https://cdn.shopify.com/s/files/1/0765/3631/6076/files/il_fullxfull.jpg?v=1783631947";

describe("approvedSourceDerivative", () => {
  it("maps any approved derivative to the 1200w source", () => {
    expect(approvedSourceDerivative(approved)).toBe("/images/portfolio/approved/artwork-1-1200w.webp");
    expect(approvedSourceDerivative("/images/portfolio/approved/x-400w.webp")).toBe("/images/portfolio/approved/x-1200w.webp");
  });
});

describe("buildImageUrl", () => {
  it("transforms approved artwork through /cdn-cgi/image when enabled", () => {
    const url = buildImageUrl({ src: approved, width: 800, quality: 70 }, true);
    expect(url).toBe("/cdn-cgi/image/width=800,quality=70,format=auto,fit=scale-down/images/portfolio/approved/artwork-1-1200w.webp");
  });

  it("passes approved artwork through unchanged when disabled", () => {
    expect(buildImageUrl({ src: approved, width: 800 }, false)).toBe(approved);
  });

  it("never transforms non-approved local paths (no private originals)", () => {
    const original = "/images/portfolio/originals/secret-1600w.webp";
    expect(buildImageUrl({ src: original, width: 800 }, true)).toBe(original);
  });

  it("keeps Shopify photography on Shopify's CDN with a responsive width", () => {
    const url = new URL(buildImageUrl({ src: shopify, width: 640 }, true));
    expect(url.hostname).toBe("cdn.shopify.com");
    expect(url.searchParams.get("width")).toBe("640");
  });

  it("never double-wraps an already-transformed URL", () => {
    const already = "/cdn-cgi/image/width=800/images/portfolio/approved/x-1200w.webp";
    expect(buildImageUrl({ src: already, width: 400 }, true)).toBe(already);
  });
});

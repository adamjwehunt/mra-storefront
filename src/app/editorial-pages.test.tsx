import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AboutPage from "./about/page";
import ContactPage from "./contact/page";

describe("reference-inspired editorial page structures", () => {
  it("keeps About to one artwork lead image and the supplied bio", () => { const markup = renderToStaticMarkup(<AboutPage />); expect(markup.match(/<img/g)).toHaveLength(1); expect(markup).toContain("about-page"); expect(markup).toContain("Demo biography."); });
  it("gives Contact a distinct three-artwork vertical sequence and labelled social link", () => { const markup = renderToStaticMarkup(<ContactPage />); expect(markup.match(/<img/g)).toHaveLength(3); expect(markup).toContain("contact-page__stack"); expect(markup).toContain('aria-label="Instagram"'); });
});

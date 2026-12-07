import { describe, expect, it } from "vitest";
import { convertDashListsToHtml, linkInstagramMentions, removeEtsyLinks, removeSizeListingSentences, presentProductDescription, repairDoubleEncodedEntities } from "./product-description";

describe("presentProductDescription", () => {
  it("uses a concise label for pasted internal product paths", () => {
    expect(presentProductDescription('<p>For the smaller print, <a href="/products/catphomet-art-print">/products/catphomet-art-print</a>.</p>'))
      .toBe('<p>For the smaller print, <a href="/products/catphomet-art-print">go here</a>.</p>');
  });

  it("preserves descriptive link text and external links", () => {
    expect(presentProductDescription('<a href="/products/catphomet-art-print">Related print</a> <a href="https://example.com">https://example.com</a>'))
      .toBe('<a href="/products/catphomet-art-print">Related print</a> <a href="https://example.com">https://example.com</a>');
  });

  it("repairs double-encoded entities from entity-encoded listing uploads", () => {
    expect(repairDoubleEncodedEntities("<p>Let&amp;#39;s explore &amp;quot;places&amp;quot; &amp;amp; more</p>"))
      .toBe("<p>Let&#39;s explore &quot;places&quot; &amp; more</p>");
    expect(presentProductDescription("<p>Let&amp;#39;s go</p>")).toBe("<p>Let&#39;s go</p>");
  });

  it("links @marisariveraart mentions without touching existing anchors or attributes", () => {
    expect(linkInstagramMentions("<p>Follow me: @marisariveraart</p>"))
      .toBe('<p>Follow me: <a href="https://www.instagram.com/marisariveraart/" target="_blank" rel="noreferrer">@marisariveraart</a></p>');
    const alreadyLinked = '<a href="https://instagram.com/x">@marisariveraart</a>';
    expect(linkInstagramMentions(alreadyLinked)).toBe(alreadyLinked);
    expect(presentProductDescription("<p>Instagram: @marisariveraart!</p>")).toContain('rel="noreferrer">@marisariveraart</a>!');
  });
});

describe("size-listing sentence removal", () => {
  const tail = "<p>For more cute cat and spooky art, follow me on Instagram: @marisariveraart</p>";

  it("removes single-size statements", () => {
    for (const sentence of ["This listing is for an 8x10 print.", "This listing is for an 5x7 print.", "This listing is for the 8x10 size.", "This listing is for the 5x7 print."]) {
      expect(removeSizeListingSentences(`<p>About this print:</p><p>- Matte finish<br>- 1/4 inch white border or no border</p><p>${sentence}</p>${tail}`))
        .toBe(`<p>About this print:</p><p>- Matte finish<br>- 1/4 inch white border or no border</p>${tail}`);
    }
  });

  it("removes sibling-listing pointers, including internal and Etsy links", () => {
    expect(presentProductDescription('<p>- Signed on the back</p><p>This listing is for the 8x10 print. For a 5x7 print, go here: <a href="/products/autumn-cat-art-print-poberry-on-falling-oak-leaves">/products/autumn-cat-art-print-poberry-on-falling-oak-leaves</a></p>' + tail))
      .toBe("<ul><li>Signed on the back</li></ul>" + presentProductDescription(tail));
    expect(removeSizeListingSentences('<p>This listing is for a 5x7 print.  For the 8x10 print, go here: <a href="/products/catphomet-art-print-baphomet-cat-self-love-art">/products/catphomet-art-print-baphomet-cat-self-love-art</a></p>' + tail)).toBe(tail);
    expect(removeSizeListingSentences("<p>- Cute and chonky</p><p>This listing is for the 5x7 size. For the 8x10 size, go here: https://www.etsy.com/listing/892139853/chonk-art-print-cat-art-wall-art?ref=shop_home_active_1</p>" + tail))
      .toBe("<p>- Cute and chonky</p>" + tail);
  });

  it("leaves unrelated text, including other listings, untouched", () => {
    const html = '<p>This listing is for the purchase of a “Tattoo Ticket.”</p><p>- 1/4 inch white border or no border</p>';
    expect(removeSizeListingSentences(html)).toBe(html);
  });
});

describe("removeSizeListingSentences on plain-text excerpts", () => {
  it("drops a sibling-size pointer whose link has become a bare product path", () => {
    const text = "Fun and cute For the 5x7 print, go here: /products/catphomet-art-print-spooky-cat-lover-gift For more cute cat and spooky art, follow me on Instagram: @marisariveraart";
    expect(removeSizeListingSentences(text)).toBe("Fun and cute  For more cute cat and spooky art, follow me on Instagram: @marisariveraart");
  });
});

describe("dash list conversion", () => {
  it("turns a real Shopify bullet paragraph into a list and keeps the Instagram sentence last", () => {
    const html = "<p>There’s a witch in the window.</p><p>About this print:</p><p>- Matte finish<br>- Signed on the back<br>- hauntingly beautiful</p><p>This listing is for an 8x10 print.</p><p>For more cute cat and spooky art, follow me on Instagram: @marisariveraart</p>";
    const result = presentProductDescription(html);
    expect(result).toContain("<ul><li>Matte finish</li><li>Signed on the back</li><li>hauntingly beautiful</li></ul>");
    expect(result).not.toContain("- Matte");
    expect(result).not.toContain("This listing is for");
    expect(result.endsWith("</a></p>")).toBe(true);
    expect(result.indexOf("<ul>")).toBeLessThan(result.indexOf("Instagram"));
  });

  it("keeps non-list lines in a mixed paragraph and leaves hyphenated prose alone", () => {
    expect(convertDashListsToHtml("<p>Made with:<br>- crystal beads<br>- wire<br>Hang gently.</p>"))
      .toBe("<p>Made with:</p><ul><li>crystal beads</li><li>wire</li></ul><p>Hang gently.</p>");
    expect(convertDashListsToHtml("<p>A well-known - and loved - cat.</p><p>-5 degrees</p>"))
      .toBe("<p>A well-known - and loved - cat.</p><p>-5 degrees</p>");
  });

  it("handles list items containing links", () => {
    expect(convertDashListsToHtml('<p>- Matte<br>- See <a href="/x">this</a></p>'))
      .toBe('<ul><li>Matte</li><li>See <a href="/x">this</a></li></ul>');
  });
});

describe("removeEtsyLinks", () => {
  it("drops Etsy anchors and bare URLs with their lead-in, keeping other text", () => {
    expect(removeEtsyLinks('<p>Printed with care.</p><p>Find the larger one here: <a href="https://www.etsy.com/listing/1/x">https://www.etsy.com/listing/1/x</a></p><p>Thanks!</p>'))
      .toBe("<p>Printed with care.</p><p>Thanks!</p>");
    expect(presentProductDescription("<p>Signed. Shop more: https://www.etsy.com/shop/MarisaRiveraArt</p>")).toBe("<p>Signed.</p>");
  });

  it("leaves text that merely mentions Etsy without a link", () => {
    const html = "<p>Viewed in your Etsy account.</p>";
    expect(removeEtsyLinks(html)).toBe(html);
  });
});

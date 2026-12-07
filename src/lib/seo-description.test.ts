import { describe, expect, it } from "vitest";
import { plainTextFromHtml } from "@/lib/site";
import { removeSizeListingSentences } from "@/lib/catalog/product-description";
import { cleanMetaSourceText, metaDescriptionFromText, sizeSupplement, truncateAtSentence } from "./seo-description";

const variant = (size: string) => ({ id: size, title: size, availableForSale: true, price: { amount: "16.00", currencyCode: "USD" }, selectedOptions: [{ name: "Size", value: size }], image: null });
const text = (html: string) => plainTextFromHtml(removeSizeListingSentences(html));

// Real descriptions from the Shopify product backup (2026-11-15).
const WITCH = "<p>There’s a witch in the window, but when about the stairs?  This piece was inspired by a photo taken by Rikki from @ColdOctober on Instagram.</p><p>About this print:</p><p>- Matte finish<br>- Signed on the back<br>- hauntingly beautiful</p><p>This listing is for an 8x10 print.</p><p>For more cute cat and spooky art, follow me on Instagram: @marisariveraart</p>";
const POSSUM = "<p>The possum has a sophisticated pallet and will only drink the finest, most urban, metal or plastic can-crafted trash juice.</p><p>About this sticker:</p><p>- Matte vinyl finish<br>- Made with eco friendly inks<br>- Magical and trashy</p><p>For more cute cat and spooky art, follow me on Instagram: @marisariveraart</p>";
const MOON_MIRROR = "<p>Maybe they are trying to mirror the moon.  Maybe we all do.</p><p>About this print:</p><p>- Matte finish<br>- Magical and Haunted<br>- Signed on the back<br>- Option of 1/4 inch white border or no border</p><p>For more cute cat and spooky art, follow me on Instagram @marisariveraart</p>";
const CARD = "<p>What better way to bless the (year round) season than with many pumpkin blessings!</p><p>I love snail mail and love to send letters out of the blue to the people I love.  I hope you will too!</p><p>About this card:</p><p>- 4.25 x 5.5 inches<br>- White envelope included<br>- Blank inside<br>- Logo on back</p><p>For more cute cat and spooky art, follow me on Instagram @marisariveraart</p>";
const BARE_BULLETS = "<p>She waits in the river, for she is the River Spook.</p><p>- Matte finish<br>- Signed on the back<br>- hauntingly beautiful</p><p>For more cute cat and spooky art, follow me on Instagram: @marisariveraart</p>";
const PIN = "<p>Fluffy Monday is a kitty who wi make everything, even Mondays, feel warm and… fluffy.</p><p>Enamel Pin Details:</p><p>- Hard Enamel<br>- 1 1/2 inches tall</p><p>For more cute and spooky art, follow me on Instagram @marisariveraart.</p>";

describe("cleanMetaSourceText", () => {
  it("drops the About heading, its bullets and the Instagram call to action", () => {
    expect(cleanMetaSourceText(text(POSSUM))).toBe("The possum has a sophisticated pallet and will only drink the finest, most urban, metal or plastic can-crafted trash juice.");
    expect(cleanMetaSourceText(text(MOON_MIRROR))).toBe("Maybe they are trying to mirror the moon. Maybe we all do.");
    expect(cleanMetaSourceText(text(CARD))).toBe("What better way to bless the (year round) season than with many pumpkin blessings! I love snail mail and love to send letters out of the blue to the people I love. I hope you will too!");
  });

  it("drops bullets that have no heading, and Details lists", () => {
    expect(cleanMetaSourceText(text(BARE_BULLETS))).toBe("She waits in the river, for she is the River Spook.");
    expect(cleanMetaSourceText(text(PIN))).toBe("Fluffy Monday is a kitty who wi make everything, even Mondays, feel warm and… fluffy.");
  });

  it("keeps mid-sentence dashes and ordinary prose", () => {
    expect(cleanMetaSourceText("A cat - a very good one - sits here.")).toBe("A cat - a very good one - sits here.");
  });
});

describe("truncateAtSentence", () => {
  it("cuts at a sentence boundary without an ellipsis", () => {
    const value = `${"One short sentence here. ".repeat(3)}${"x".repeat(100)}.`;
    expect(truncateAtSentence(value, 155)).toBe("One short sentence here. One short sentence here. One short sentence here.");
  });

  it("falls back to a word boundary plus an ellipsis only when the first sentence is too long", () => {
    const long = "word ".repeat(60).trim();
    const result = truncateAtSentence(long, 100);
    expect(result.length).toBeLessThanOrEqual(100);
    expect(result.endsWith("…")).toBe(true);
    expect(result).not.toMatch(/\s…$/);
  });
});

describe("metaDescriptionFromText", () => {
  it("never leaks listing boilerplate for real products", () => {
    for (const html of [WITCH, POSSUM, MOON_MIRROR, CARD, BARE_BULLETS, PIN]) {
      const description = metaDescriptionFromText(text(html));
      expect(description).not.toMatch(/About this|Matte finish|Signed on the back|follow me on Instagram|@marisariveraart/i);
      expect(description.length).toBeLessThanOrEqual(155);
    }
  });

  it("uses whole sentences", () => {
    expect(metaDescriptionFromText(text(WITCH))).toBe("There’s a witch in the window, but when about the stairs? This piece was inspired by a photo taken by Rikki from @ColdOctober on Instagram.");
  });

  it("appends the size line to short copy only when the product has Size values", () => {
    const short = text(MOON_MIRROR);
    expect(metaDescriptionFromText(short, [variant("5x7"), variant("8x10")])).toBe("Maybe they are trying to mirror the moon. Maybe we all do. Signed art print by Marisa Rivera, available in 5×7 and 8×10.");
    expect(metaDescriptionFromText(short, [variant("8x8")])).toBe("Maybe they are trying to mirror the moon. Maybe we all do. Signed art print by Marisa Rivera, available in 8×8.");
    expect(metaDescriptionFromText(short, [])).toBe("Maybe they are trying to mirror the moon. Maybe we all do.");
  });

  it("does not pad descriptions that are already long enough", () => {
    expect(metaDescriptionFromText(text(WITCH), [variant("5x7"), variant("8x10")])).not.toContain("Signed art print");
  });

  it("sizeSupplement is null without a Size option", () => {
    expect(sizeSupplement([{ ...variant("x"), selectedOptions: [{ name: "Border", value: "No Border" }] }])).toBeNull();
  });
});

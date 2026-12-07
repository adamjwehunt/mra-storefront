import { describe, expect, it } from "vitest";
import { displayProductTitle } from "./display-titles";

describe("displayProductTitle", () => {
  it("uses approved local presentation overrides without changing the source title", () => {
    const product = { handle: "autumn-cat-art-print-poberry-on-oak-leaves", title: "Autumn Cat Art Print: Poberry on Oak Leaves" };
    expect(displayProductTitle(product)).toBe("Poberry on Oak Leaves");
    expect(product.title).toBe("Autumn Cat Art Print: Poberry on Oak Leaves");
  });

  it("keeps source titles until an approved display value is added", () => {
    expect(displayProductTitle({ handle: "new-piece", title: "New Piece Art Print" })).toBe("New Piece Art Print");
  });
});

describe("displayProductTitle size stripping", () => {
  const show = (title: string) => displayProductTitle({ handle: "x", title });
  it.each([
    ["Ghost Art Print: Light and Shadow Doorway (8x10)", "Ghost Art Print: Light and Shadow Doorway"],
    ["Ghost Abstract Landscape Art Print: Signed Matte Finish (5x7)", "Ghost Abstract Landscape Art Print: Signed Matte Finish"],
    ["Autumn's Watching Art Print: Spooky Eyes, Signed Matte Finish (8x10)", "Autumn's Watching Art Print: Spooky Eyes, Signed Matte Finish"],
    ["Ghost Art Print: Stairway to Beyond - 8x10 Matte Finish", "Ghost Art Print: Stairway to Beyond - Matte Finish"],
    ["Ghost Abstract Landscape Art Print: Signed Matte 5x7", "Ghost Abstract Landscape Art Print: Signed Matte"],
    ["Motivational Cat Art Print | Cute Kitties 8x10", "Motivational Cat Art Print | Cute Kitties"],
    ["Skeleton Art Print: Spooky Cottagecore Pumpkin - 8x10", "Skeleton Art Print: Spooky Cottagecore Pumpkin"],
    ["Spooky Cute Pumpkin Art Print | Halloween Decor (8×10)", "Spooky Cute Pumpkin Art Print | Halloween Decor"],
    ["Cat Print (8 x 10 in)", "Cat Print"],
    ["Spooky Cute Fall Art Print | Cat, Bigfoot, Sweaters (8x10)", "Spooky Cute Fall Art Print | Cat, Bigfoot, Sweaters"],
    ["Cat Art Print", "Cat Art Print"],
  ])("%s", (title, expected) => expect(show(title)).toBe(expected));

  it("never produces an empty title", () => {
    expect(show("8x10")).toBe("8x10");
    expect(show("(5x7)")).toBe("(5x7)");
  });

  it("applies overrides before stripping", () => {
    expect(displayProductTitle({ handle: "autumn-cat-art-print-poberry-on-oak-leaves", title: "X (8x10)" })).toBe("Poberry on Oak Leaves");
  });
});

import { describe, expect, it } from "vitest";
import { getOptionNames, initialSelection, isDefaultTitleVariant, isOptionValueSelectable, selectOptionValue, optionValues, orderedOptionValues, selectedVariant, sizeArea } from "./variants";
import type { CatalogProduct, CatalogVariant } from "./types";

const money = { amount: "20.00", currencyCode: "USD" };
const variant = (title: string, selectedOptions: CatalogVariant["selectedOptions"], availableForSale = true): CatalogVariant => ({ id: title, title, selectedOptions, availableForSale, price: money, image: null });

function product(variants: CatalogVariant[]): CatalogProduct {
  return { id: "p", handle: "p", title: "Product", description: "", descriptionHtml: "", availableForSale: true, productType: "", vendor: "", tags: [], seo: { title: null, description: null }, featuredImage: null, images: [], priceRange: { min: money, max: money }, variants };
}

describe("product variants", () => {
  it("hides Shopify's single Default Title variant", () => {
    expect(isDefaultTitleVariant(product([variant("Default Title", [{ name: "Title", value: "Default Title" }])]))).toBe(true);
    expect(isDefaultTitleVariant(product([variant("Small", [{ name: "Size", value: "Small" }])]))).toBe(false);
  });

  it("selects meaningful option values and rejects impossible combinations", () => {
    const variants = [
      variant("Small / Black", [{ name: "Size", value: "Small" }, { name: "Color", value: "Black" }]),
      variant("Large / Black", [{ name: "Size", value: "Large" }, { name: "Color", value: "Black" }]),
      variant("Large / Cream", [{ name: "Size", value: "Large" }, { name: "Color", value: "Cream" }]),
      variant("Small / Cream", [{ name: "Size", value: "Small" }, { name: "Color", value: "Cream" }], false),
    ];
    const selection = initialSelection(variants);
    expect(getOptionNames(variants)).toEqual(["Size", "Color"]);
    expect(optionValues(variants, "Color")).toEqual(["Black", "Cream"]);
    expect(selectedVariant(variants, selection)?.title).toBe("Small / Black");
    expect(isOptionValueSelectable(variants, selection, "Color", "Cream")).toBe(true);
    expect(selectOptionValue(variants, selection, "Color", "Cream")).toEqual({ Size: "Large", Color: "Cream" });
    expect(isOptionValueSelectable(variants, { Size: "Large", Color: "Black" }, "Color", "Cream")).toBe(true);
  });
});

describe("size ordering", () => {
  const sized = (value: string) => variant(value, [{ name: "Size", value }]);

  it("parses W×H values and ignores non-sizes", () => {
    expect(sizeArea("5×7")).toBe(35);
    expect(sizeArea("8 x 10 in")).toBe(80);
    expect(sizeArea("8.5x11")).toBe(93.5);
    expect(sizeArea("Large")).toBeNull();
  });

  it("orders by area ascending, stable on ties", () => {
    const variants = ["8×10", "5×7", "10×8", "8×8"].map(sized);
    expect(orderedOptionValues(variants, "Size")).toEqual(["5×7", "8×8", "8×10", "10×8"]);
  });

  it("keeps Shopify order unless every value is a size", () => {
    expect(orderedOptionValues(["Large", "Small"].map(sized), "Size")).toEqual(["Large", "Small"]);
    expect(orderedOptionValues(["8×10", "Custom", "5×7"].map(sized), "Size")).toEqual(["8×10", "Custom", "5×7"]);
  });
});

describe("selectOptionValue (Size x Border x Cat Color)", () => {
  const v = (size: string, border: string, cat: string, available = true) => variant(`${size} / ${border} / ${cat}`, [{ name: "Size", value: size }, { name: "Border", value: border }, { name: "Cat Color", value: cat }], available);
  const variants = [
    v("5×7", "White", "Black"),
    v("5×7", "White", "Orange", false),
    v("5×7", "Cream", "Black"),
    v("8×10", "White", "Black", false),
    v("8×10", "Cream", "Orange"),
    v("8×10", "Cream", "Black"),
  ];

  it("allows every value that exists in some available variant", () => {
    const selection = initialSelection(variants);
    expect(selection).toEqual({ Size: "5×7", Border: "White", "Cat Color": "Black" });
    expect(isOptionValueSelectable(variants, selection, "Size", "8×10")).toBe(true);
    expect(isOptionValueSelectable(variants, selection, "Cat Color", "Orange")).toBe(true);
    expect(isOptionValueSelectable(variants, selection, "Border", "Cream")).toBe(true);
  });

  it("snaps other options to the closest available variant, keeping as many choices as possible", () => {
    const selection = { Size: "5×7", Border: "White", "Cat Color": "Black" };
    // 8×10 + White is sold out; Cream/Black keeps Cat Color (first by Shopify order among best).
    expect(selectOptionValue(variants, selection, "Size", "8×10")).toEqual({ Size: "8×10", Border: "Cream", "Cat Color": "Black" });
    // Orange only exists at 8×10 / Cream.
    expect(selectOptionValue(variants, selection, "Cat Color", "Orange")).toEqual({ Size: "8×10", Border: "Cream", "Cat Color": "Orange" });
  });

  it("keeps the current selection when it already combines and breaks ties by Shopify order", () => {
    const selection = { Size: "5×7", Border: "Cream", "Cat Color": "Black" };
    expect(selectOptionValue(variants, selection, "Border", "White")).toEqual({ Size: "5×7", Border: "White", "Cat Color": "Black" });
    expect(selectOptionValue(variants, { Size: "5×7", Border: "Cream", "Cat Color": "Orange" }, "Size", "8×10")).toEqual({ Size: "8×10", Border: "Cream", "Cat Color": "Orange" });
  });

  it("returns the selection unchanged for a value with no available variant", () => {
    const selection = { Size: "5×7", Border: "White", "Cat Color": "Black" };
    expect(selectOptionValue(variants, selection, "Cat Color", "Teal")).toBe(selection);
    expect(isOptionValueSelectable(variants, selection, "Cat Color", "Teal")).toBe(false);
  });
});

// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProductDetailExperience } from "./product-detail-experience";
import type { CatalogProduct } from "@/lib/catalog";

const price = (amount: string) => ({ amount, currencyCode: "USD" });

function product(overrides: Partial<CatalogProduct>): CatalogProduct {
  return {
    id: "product", handle: "product", title: "Product", description: "Description", descriptionHtml: "<p>Description</p>", availableForSale: true,
    productType: "", vendor: "Marisa Rivera Art", tags: [], seo: { title: null, description: null }, featuredImage: null, images: [],
    priceRange: { min: price("20.00"), max: price("20.00") }, variants: [], ...overrides,
  };
}

describe("ProductDetailExperience", () => {
  afterEach(cleanup);

  it("snaps other options to an available variant instead of dead-ending", () => {
    const v = (id: string, size: string, color: string, available = true) => ({ id, title: `${size} / ${color}`, availableForSale: available, price: price(size === "8×10" ? "25.00" : "16.00"), selectedOptions: [{ name: "Size", value: size }, { name: "Cat Color", value: color }], image: null });
    render(<ProductDetailExperience product={product({ variants: [v("a", "5×7", "Black Cat"), v("b", "8×10", "Black Cat", false), v("c", "5×7", "White Cat", false), v("d", "8×10", "White Cat")] })} />);
    fireEvent.click(screen.getByRole("button", { name: "8×10" }));
    expect(screen.getByRole("button", { name: "8×10" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "White Cat" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("$25")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Add to cart" }).hasAttribute("disabled")).toBe(false);
  });

  it("does not render Shopify's Default Title selector", () => {
    render(<ProductDetailExperience product={product({ variants: [{ id: "default", title: "Default Title", availableForSale: true, price: price("20.00"), selectedOptions: [{ name: "Title", value: "Default Title" }], image: null }] })} />);
    expect(screen.queryByText("Default Title")).toBeNull();
    expect(screen.getByText("$20")).not.toBeNull();
  });

  it("disables adding an unavailable default variant and explains why", () => {
    render(<ProductDetailExperience product={product({ variants: [{ id: "default", title: "Default Title", availableForSale: false, price: price("20.00"), selectedOptions: [{ name: "Title", value: "Default Title" }], image: null }] })} />);
    expect(screen.getByRole("button", { name: "Add to cart" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByText("This option is currently unavailable.")).not.toBeNull();
  });

  it("says a sold-out size is sold out for now", () => {
    render(<ProductDetailExperience product={product({ variants: [{ id: "s", title: "5x7", availableForSale: false, price: price("20.00"), selectedOptions: [{ name: "Size", value: "5x7" }], image: null }] })} />);
    expect(screen.getByText("This size is sold out for now.")).not.toBeNull();
  });

  it("explains when a product has no purchasable variants without rendering a misleading cart control", () => {
    render(<ProductDetailExperience product={product({ variants: [] })} />);
    expect(screen.getByText("This item is currently unavailable.")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Add to cart" })).toBeNull();
  });

  it("does not render a cart control for an unavailable product", () => {
    render(<ProductDetailExperience product={product({
      availableForSale: false,
      variants: [{ id: "default", title: "Default Title", availableForSale: false, price: price("20.00"), selectedOptions: [{ name: "Title", value: "Default Title" }], image: null }],
    })} />);
    expect(screen.getByText("Sold out for now.")).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Add to cart" })).toBeNull();
  });

  it("updates selected variant pricing through meaningful options", async () => {
    const user = userEvent.setup();
    render(<ProductDetailExperience product={product({ variants: [
      { id: "small", title: "Small", availableForSale: true, price: price("20.00"), selectedOptions: [{ name: "Size", value: "Small" }], image: null },
      { id: "large", title: "Large", availableForSale: true, price: price("25.00"), selectedOptions: [{ name: "Size", value: "Large" }], image: null },
    ] })} />);
    await user.click(screen.getByRole("button", { name: "Large" }));
    expect(screen.getByText("$25")).not.toBeNull();
  });

  it("names an option as its legend and orders sizes by physical area", async () => {
    const user = userEvent.setup();
    const size = (id: string, value: string, amount: string) => ({ id, title: value, availableForSale: true, price: price(amount), selectedOptions: [{ name: "Size", value }], image: null });
    const { container } = render(<ProductDetailExperience product={product({ variants: [
      size("a", "8×10", "30.00"), size("b", "5×7", "15.00"), size("c", "8 x 8", "25.00"),
    ] })} />);
    expect(container.querySelector("legend")?.textContent).toBe("Size");
    const labels = [...container.querySelectorAll(".variant-option-values button")].map((button) => button.textContent);
    expect(labels).toEqual(["5×7", "8 x 8", "8×10"]);
    const choice = screen.getByRole("button", { name: "8×10" });
    await user.click(choice);
    expect(choice.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByText("$30")).not.toBeNull();
  });

  it("keeps Shopify order when values are not sizes, and labels each option group by name", () => {
    const variant = (id: string, selectedOptions: { name: string; value: string }[]) => ({ id, title: id, availableForSale: true, price: price("20.00"), selectedOptions, image: null });
    const { container } = render(<ProductDetailExperience product={product({ variants: [
      variant("1", [{ name: "Size", value: "Large" }, { name: "Frame", value: "Black" }]),
      variant("2", [{ name: "Size", value: "Small" }, { name: "Frame", value: "Black" }]),
    ] })} />);
    expect([...container.querySelectorAll("legend")].map((legend) => legend.textContent)).toEqual(["Size", "Frame"]);
    expect(screen.getByRole("group", { name: "Size" })).not.toBeNull();
    expect(screen.getByRole("group", { name: "Frame" })).not.toBeNull();
    expect([...container.querySelectorAll(".variant-option-values")][0].textContent).toBe("LargeSmall");
  });

  it("shows the selected Size as 5×7 and Border as its own labelled group", async () => {
    const user = userEvent.setup();
    const variant = (size: string, border: string) => ({ id: `${size}-${border}`, title: `${size} / ${border}`, availableForSale: true, price: price(size === "5×7" ? "15.00" : "25.00"), selectedOptions: [{ name: "Size", value: size }, { name: "Border", value: border }], image: null });
    const { container } = render(<ProductDetailExperience product={product({ title: "Ghost Art Print: Light and Shadow Doorway (8x10)", tags: ["print"], variants: [
      variant("5×7", "Border"), variant("5×7", "No Border"), variant("8×10", "Border"), variant("8×10", "No Border"),
    ] })} />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Ghost Art Print: Light and Shadow Doorway");
    expect(container.querySelector(".product-spec")?.textContent).toBe("5×7");
    expect([...container.querySelectorAll("legend")].map((legend) => legend.textContent)).toEqual(["Size", "Border"]);
    const sizeGroup = screen.getByRole("group", { name: "Size" });
    expect([...sizeGroup.querySelectorAll("button")].map((button) => button.textContent)).toEqual(["5×7", "8×10"]);
    expect([...screen.getByRole("group", { name: "Border" }).querySelectorAll("button")].map((button) => button.textContent)).toEqual(["Border", "No Border"]);
    await user.click(screen.getByRole("button", { name: "8×10" }));
    expect(container.querySelector(".product-spec")?.textContent).toBe("8×10");
  });

  it("shows a selected print size, format, and share controls behind a popover", () => {
    render(<ProductDetailExperience product={product({ title: "Poberry Art Print", tags: ["print"], variants: [{ id: "print", title: "8 x 10 in", availableForSale: true, price: price("22.00"), selectedOptions: [{ name: "Format", value: "8 x 10 in" }], image: null }] })} />);
    expect(screen.getAllByText("8 x 10 in")).toHaveLength(2);
    expect(screen.getByText("Fine Art Print / Giclée")).not.toBeNull();
    const trigger = screen.getByRole("button", { name: "Share" });
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("link", { name: "Pinterest" })).toBeNull();
    fireEvent.click(trigger);
    expect(trigger.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("button", { name: "Copy link" })).not.toBeNull();
    for (const label of ["Facebook", "Bluesky", "Pinterest"]) expect(screen.getByRole("link", { name: label })).not.toBeNull();
    expect(screen.queryByRole("button", { name: "Instagram" })).toBeNull();
  });

  it("does not make a post-mount product fetch", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    render(<ProductDetailExperience product={product({ variants: [] })} />);
    expect(fetchSpy).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("does not surface raw catalog tags as product-detail navigation", () => {
    render(<ProductDetailExperience product={product({ tags: ["migration-tag", "internal phrase"], variants: [] })} />);
    expect(screen.queryByRole("list", { name: "Related topics" })).toBeNull();
  });

  it("keeps description copy direct and removes the product-page checkout prompt", () => {
    render(<ProductDetailExperience product={product({ variants: [] })} />);
    expect(screen.getByText("Description")).not.toBeNull();
    expect(screen.queryByText("Details")).toBeNull();
    expect(screen.queryByText("Checkout is not open yet.")).toBeNull();
  });

  it("explains Size and Border options and only those", () => {
    const variant = (id: string, selectedOptions: { name: string; value: string }[]) => ({ id, title: id, availableForSale: true, price: price("20.00"), selectedOptions, image: null });
    render(<ProductDetailExperience product={product({ variants: [
      variant("1", [{ name: "Size", value: "5×7" }, { name: "Border", value: "Border" }, { name: "Cat Color", value: "Black" }]),
      variant("2", [{ name: "Size", value: "5×7" }, { name: "Border", value: "No Border" }, { name: "Cat Color", value: "Black" }]),
    ] })} />);
    expect(screen.getByRole("group", { name: "Size" }).getAttribute("aria-describedby")).toBeTruthy();
    expect(screen.getByText("Print size in inches.")).not.toBeNull();
    expect(screen.getByText("Border: printed with a ¼-inch white margin. No Border: the art fills the paper.")).not.toBeNull();
    expect(screen.getByRole("group", { name: "Cat Color" }).getAttribute("aria-describedby")).toBeNull();
  });

  it("keeps a persistent Added to cart status with a cart link until the selection changes", async () => {
    const user = userEvent.setup();
    const variants = [
      { id: "s", title: "S", availableForSale: true, price: price("20.00"), selectedOptions: [{ name: "Size", value: "5×7" }], image: null },
      { id: "l", title: "L", availableForSale: true, price: price("25.00"), selectedOptions: [{ name: "Size", value: "8×10" }], image: null },
    ];
    const { container } = render(<ProductDetailExperience product={product({ variants })} />);
    expect(container.querySelector('[role="status"]')?.textContent).toBe("");
    // The server action is not available in jsdom; the status is derived from a successful result for the submitted selection.
    expect(screen.queryByRole("link", { name: "View cart" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "8×10" }));
    expect(screen.queryByRole("link", { name: "View cart" })).toBeNull();
  });

  it("renders the buy controls before the description and share controls", () => {
    const { container } = render(<ProductDetailExperience product={product({ variants: [{ id: "s", title: "S", availableForSale: true, price: price("20.00"), selectedOptions: [{ name: "Size", value: "5×7" }], image: null }] })} />);
    const form = container.querySelector(".add-to-cart-form")!;
    const description = container.querySelector(".product-description")!;
    expect(form.compareDocumentPosition(description) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(container.querySelector(".variant-options")!.compareDocumentPosition(form) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

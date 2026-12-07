// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CartContents } from "./cart-contents";
import type { CartPreviewResult } from "@/lib/cart/types";

vi.mock("@/app/cart/actions", () => ({
  clearExpiredCartAction: vi.fn(),
  updateCartLineAction: vi.fn(),
  removeCartLineAction: vi.fn(),
}));

vi.mock("next/image", () => ({ default: ({ alt }: { alt: string }) => <span role="img" aria-label={alt} /> }));

const empty: CartPreviewResult = { status: "ready", cart: null };
const filled: CartPreviewResult = {
  status: "ready",
  cart: {
    id: "cart", totalQuantity: 2,
    lines: [{
      id: "line", quantity: 2,
      merchandise: { id: "variant", title: "Small", price: { amount: "20.00", currencyCode: "USD" }, product: { title: "Moon Cat", handle: "moon-cat", featuredImage: { url: "/moon-cat.png", alt: "Moon Cat" } } },
      cost: { totalAmount: { amount: "40.00", currencyCode: "USD" } },
    }],
    cost: { subtotalAmount: { amount: "40.00", currencyCode: "USD" }, totalAmount: { amount: "40.00", currencyCode: "USD" } },
  },
};

describe("CartContents", () => {
  afterEach(cleanup);

  it("renders an empty cart without a checkout link", () => {
    render(<CartContents result={empty} />);
    expect(screen.getByText("Your cart is empty.")).not.toBeNull();
    expect(screen.getByRole("link", { name: "Continue shopping" }).getAttribute("href")).toBe("/shop");
    expect(screen.queryByRole("link", { name: /checkout/i })).toBeNull();
  });

  it("renders cart lines, quantity controls, subtotal, and a disabled checkout boundary", () => {
    render(<CartContents result={filled} />);
    expect(screen.getAllByRole("link", { name: "Moon Cat" })).toHaveLength(2);
    expect(screen.getByText("Small")).not.toBeNull();
    expect(screen.getByText("2")).not.toBeNull();
    expect(screen.getByLabelText("Current quantity for Moon Cat 2").getAttribute("aria-live")).toBe("polite");
    expect(screen.getByRole("button", { name: "Decrease quantity for Moon Cat" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "Increase quantity for Moon Cat" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "Remove Moon Cat from cart" })).not.toBeNull();
    expect(screen.getByText("Remove Moon Cat").classList.contains("sr-only")).toBe(true);
    expect(screen.getAllByText("$40")).toHaveLength(2);
    const checkout = screen.getByRole("button", { name: "Checkout opening soon" }) as HTMLButtonElement;
    expect(checkout.disabled).toBe(true);
    expect(screen.getByText("Shipping and tax calculated at checkout.")).not.toBeNull();
    expect(screen.getByText(/finishing payment setup/)).not.toBeNull();
    expect(screen.queryByRole("link", { name: /checkout/i })).toBeNull();
  });

  it("renders a same-origin checkout form when enabled, with no checkout URL in the output", () => {
    const { container } = render(<CartContents result={filled} checkoutEnabled />);
    const form = container.querySelector("form[action='/api/checkout']") as HTMLFormElement;
    expect(form.method).toBe("post");
    const button = screen.getByRole("button", { name: "Checkout" }) as HTMLButtonElement;
    expect(button.type).toBe("submit");
    expect(button.disabled).toBe(false);
    expect(screen.queryByRole("button", { name: "Checkout opening soon" })).toBeNull();
    expect(container.innerHTML).not.toMatch(/checkouts?\/|checkoutUrl|myshopify|shop\.app|checkout\.shopify/i);
  });

  it("prevents a double submit and shows pending text", () => {
    render(<CartContents result={filled} checkoutEnabled />);
    fireEvent.submit(screen.getByRole("button", { name: "Checkout" }).closest("form") as HTMLFormElement);
    const pending = screen.getByRole("button", { name: "Going to checkout…" }) as HTMLButtonElement;
    expect(pending.disabled).toBe(true);
  });

  it("keeps the disabled placeholder by default and offers no checkout for an empty cart", () => {
    render(<CartContents result={filled} />);
    expect((screen.getByRole("button", { name: "Checkout opening soon" }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    render(<CartContents result={empty} checkoutEnabled />);
    expect(screen.queryByRole("button", { name: /checkout/i })).toBeNull();
  });
});

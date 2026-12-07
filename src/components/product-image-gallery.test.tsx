// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ProductImageGallery } from "./product-image-gallery";

const images = [
  { url: "/images/placeholders/product-frame.svg?one", alt: "First artwork", width: 800, height: 1000 },
  { url: "/images/placeholders/product-frame.svg?two", alt: "Second artwork", width: 800, height: 1000 },
  { url: "/images/placeholders/product-frame.svg?three", alt: "Third artwork", width: 800, height: 1000 },
];

async function finishLoading(name: string) {
  // next/image delivers onLoad on a microtask (after its decode() shim), so flush it.
  await act(async () => { fireEvent.load(screen.getByAltText(name)); });
}

describe("ProductImageGallery", () => {
  afterEach(cleanup);
  it("selects a dot and supports looping previous and next controls", async () => {
    const user = userEvent.setup();
    render(<ProductImageGallery images={images} />);
    const previous = screen.getByRole("button", { name: "Previous image" });
    const next = screen.getByRole("button", { name: "Next image" });
    await user.click(screen.getByRole("button", { name: "Show image 3 of 3" }));
    expect(screen.getByRole("img", { name: "Third artwork" })).not.toBeNull();
    await finishLoading("Third artwork");
    await user.click(next);
    expect(screen.getByRole("img", { name: "First artwork" })).not.toBeNull();
    await finishLoading("First artwork");
    await user.click(previous);
    expect(screen.getByRole("img", { name: "Third artwork" })).not.toBeNull();
  });

  it("supports arrow, Home, and End keyboard navigation", async () => {
    render(<ProductImageGallery images={images} />);
    const gallery = screen.getByRole("region", { name: "Product image gallery" });
    expect(gallery.getAttribute("aria-keyshortcuts")).toBe("ArrowLeft ArrowRight Home End");
    fireEvent.keyDown(gallery, { key: "ArrowRight" });
    expect(screen.getByRole("img", { name: "Second artwork" })).not.toBeNull();
    expect(screen.getByText("Image 2 of 3").getAttribute("aria-live")).toBe("polite");
    await finishLoading("Second artwork");
    fireEvent.keyDown(gallery, { key: "End" });
    expect(screen.getByRole("img", { name: "Third artwork" })).not.toBeNull();
    await finishLoading("Third artwork");
    fireEvent.keyDown(gallery, { key: "Home" });
    expect(screen.getByRole("img", { name: "First artwork" })).not.toBeNull();
    await finishLoading("First artwork");
    fireEvent.keyDown(gallery, { key: "ArrowLeft" });
    expect(screen.getByRole("img", { name: "Third artwork" })).not.toBeNull();
  });

  it("supports horizontal swipes without treating vertical scrolling as navigation", async () => {
    render(<ProductImageGallery images={images} />);
    const gallery = screen.getByRole("region", { name: "Product image gallery" });
    fireEvent.pointerDown(gallery, { clientX: 180, clientY: 40 });
    fireEvent.pointerUp(gallery, { clientX: 80, clientY: 55 });
    expect(screen.getByRole("img", { name: "Second artwork" })).not.toBeNull();
    await finishLoading("Second artwork");
    fireEvent.pointerDown(gallery, { clientX: 80, clientY: 40 });
    fireEvent.pointerUp(gallery, { clientX: 180, clientY: 55 });
    expect(screen.getByRole("img", { name: "First artwork" })).not.toBeNull();
    fireEvent.pointerDown(gallery, { clientX: 180, clientY: 40 });
    fireEvent.pointerUp(gallery, { clientX: 120, clientY: 150 });
    expect(screen.getByRole("img", { name: "First artwork" })).not.toBeNull();
  });

  it("pauses carousel interaction until the incoming image settles", async () => {
    const user = userEvent.setup();
    render(<ProductImageGallery images={images} />);
    const gallery = screen.getByRole("region", { name: "Product image gallery" });
    await user.click(screen.getByRole("button", { name: "Show image 2 of 3" }));
    expect(gallery.getAttribute("aria-busy")).toBe("true");
    expect(screen.getByRole("status", { name: "Loading image" }).querySelectorAll("i")).toHaveLength(3);
    expect((screen.getByRole("button", { name: "Next image" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(gallery, { key: "ArrowRight" });
    expect(screen.getByRole("img", { name: "Second artwork" })).not.toBeNull();
    await finishLoading("Second artwork");
    expect(gallery.getAttribute("aria-busy")).toBe("false");
    expect((screen.getByRole("button", { name: "Next image" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("mounts the remaining images for preloading once the visible image settles", async () => {
    render(<ProductImageGallery images={images} />);
    expect(screen.queryByAltText("Second artwork")).toBeNull();
    await finishLoading("First artwork");
    expect(screen.getByAltText("Second artwork")).not.toBeNull();
    expect(screen.getByAltText("Third artwork")).not.toBeNull();
    fireEvent.keyDown(screen.getByRole("region", { name: "Product image gallery" }), { key: "ArrowRight" });
    expect(screen.getByRole("region", { name: "Product image gallery" }).getAttribute("aria-busy")).toBe("true");
    await finishLoading("Second artwork");
    fireEvent.keyDown(screen.getByRole("region", { name: "Product image gallery" }), { key: "ArrowRight" });
    await finishLoading("Third artwork");
    fireEvent.keyDown(screen.getByRole("region", { name: "Product image gallery" }), { key: "ArrowRight" });
    // Every image has settled, so navigation is instant with no loading state.
    expect(screen.getByRole("region", { name: "Product image gallery" }).getAttribute("aria-busy")).toBe("false");
    expect(screen.getByRole("img", { name: "First artwork" })).not.toBeNull();
  });

  it("unblocks the carousel when an image fails to load", async () => {
    const user = userEvent.setup();
    render(<ProductImageGallery images={images} />);
    await user.click(screen.getByRole("button", { name: "Show image 2 of 3" }));
    fireEvent.error(screen.getByAltText("Second artwork"));
    expect(screen.getByRole("region", { name: "Product image gallery" }).getAttribute("aria-busy")).toBe("false");
  });

  it("omits controls for one image and uses the fallback for an empty gallery", () => {
    const { rerender } = render(<ProductImageGallery images={[images[0]]} />);
    expect(screen.queryByRole("button", { name: "Next image" })).toBeNull();
    rerender(<ProductImageGallery images={[]} />);
    expect(screen.getByRole("img", { name: "Product image unavailable." })).not.toBeNull();
  });

  it("uses a safe alt fallback when an image has no alt text", () => {
    render(<ProductImageGallery images={[{ ...images[0], alt: "" }]} />);
    expect(screen.getByRole("img", { name: "Product image." })).not.toBeNull();
  });

  it("keeps the loading treatment visual-only instead of displaying loading copy", async () => {
    const user = userEvent.setup();
    render(<ProductImageGallery images={images} />);
    await user.click(screen.getByRole("button", { name: "Show image 2 of 3" }));
    expect(screen.getByText("Loading image").classList.contains("sr-only")).toBe(true);
  });
});

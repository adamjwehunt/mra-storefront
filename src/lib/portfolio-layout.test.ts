import { describe, expect, it } from "vitest";
import { editorialGridSlot, editorialImageSizes } from "./portfolio-layout";

describe("editorial portfolio layout", () => {
  it("cycles a deterministic six-frame row sequence", () => {
    expect(Array.from({ length: 8 }, (_, index) => editorialGridSlot(index))).toEqual([1, 2, 3, 4, 5, 6, 1, 2]);
  });

  it("uses full mobile width and slot-aware desktop image candidates", () => {
    expect(editorialImageSizes(1)).toBe("(max-width: 900px) calc(100vw - 2.5rem), 61vw");
    expect(editorialImageSizes(6)).toContain("91vw");
  });
});

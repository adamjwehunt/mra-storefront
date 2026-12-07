import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

function pngSize(file: string) {
  const bytes = readFileSync(`src/app/${file}`);
  expect(bytes.subarray(1, 4).toString()).toBe("PNG");
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), colorType: bytes[25] };
}

// Next's file conventions emit the <link rel="icon"> / apple-touch-icon tags with these sizes.
describe("app icons", () => {
  it.each([["icon1.png", 48], ["icon2.png", 96], ["icon.png", 192], ["apple-icon.png", 180]])("%s is %ipx square with an alpha channel", (file, size) => {
    expect(pngSize(file)).toEqual({ width: size, height: size, colorType: 6 });
  });

  it("keeps the 16x16 favicon.ico", () => {
    expect(readFileSync("src/app/favicon.ico").length).toBeGreaterThan(0);
  });
});

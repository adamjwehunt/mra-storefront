import { describe, expect, it } from "vitest";
import { isProbePath } from "./probe-paths";

describe("isProbePath — blocks unmistakable scanner probes", () => {
  const probes = [
    "/service/.env",
    "/.env",
    "/.env.local",
    "/.env.production",
    "/server/env.js",
    "/server/constants.js",
    "/index.js",
    "/info.php",
    "/infos.php",
    "/infophp.php",
    "/servers/save.cgi",
    "/home/test/.netrc",
    "/insta-compose.yml",
    "/docker-compose.yaml",
    "/.git/config",
    "/.git",
    "/wp-config.php",
    "/wp-login.php",
    "/.aws/credentials",
    "/.ssh/id_rsa",
    "/backup.sql",
    "/config.bak",
    "/shell.aspx",
    "/admin.jsp",
  ];
  for (const path of probes) {
    it(`blocks ${path}`, () => expect(isProbePath(path)).toBe(true));
  }

  it("handles case and encoding variants", () => {
    expect(isProbePath("/SERVICE/.ENV")).toBe(true);
    expect(isProbePath("/Info.PHP")).toBe(true);
    expect(isProbePath("/%2E%65nv")).toBe(true); // encoded ".env"
    expect(isProbePath("/service//.env")).toBe(true); // repeated slashes
  });
});

describe("isProbePath — preserves legitimate routes and assets", () => {
  const allowed = [
    "/",
    "/shop",
    "/work",
    "/about",
    "/contact",
    "/cart",
    "/prints",
    "/stickers",
    "/pins",
    "/cards",
    "/robots.txt",
    "/sitemap.xml",
    "/favicon.ico",
    "/products/autumn-cat-art-print-fall-leaves-cozy-home-decor",
    "/products/abstract-landscape-art-print-ghostly-sky-signed-matte-finish-8x10",
    "/work/artwork-1",
    "/shop/category/art-print",
    "/images/portfolio/approved/artwork-1-1200w.webp",
    "/api/shop-products",
    "/dev/raw-art-review",
    "/some-unknown-human-page",
  ];
  for (const path of allowed) {
    it(`allows ${path}`, () => expect(isProbePath(path)).toBe(false));
  }
});

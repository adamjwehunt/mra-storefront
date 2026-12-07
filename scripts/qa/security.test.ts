import { describe, expect, it } from "vitest";
import { runSecurityQa } from "./security.mjs";

const BASELINE = {
  "content-security-policy": "base-uri 'self'; frame-ancestors 'none'; object-src 'none'",
  "permissions-policy": "camera=(), geolocation=(), microphone=()",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
};

function response(path: string, mode: "production" | "preview") {
  const privatePath = path === "/api/cart-status" || path === "/api/checkout";
  const notFound = path === "/qa-security-not-found" || path === "/.env.production";
  const status = path === "/api/checkout" || notFound ? 404 : 200;
  const headers = new Headers({
    ...BASELINE,
    ...(mode === "production" ? { "strict-transport-security": "max-age=31536000" } : {}),
    ...(privatePath || path === "/.env.production" ? {
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex",
    } : {}),
    ...(mode === "preview" ? { "x-robots-tag": "noindex, nofollow" } : {}),
  });
  const body = path === "/api/cart-status"
    ? JSON.stringify({ itemCount: 0, total: null, status: "ready" })
    : path === "/api/checkout"
      ? JSON.stringify({ error: "not found" })
      : path === "/.env.production"
        ? "Not Found"
        : path === "/qa-security-not-found"
          ? '<meta name="robots" content="noindex, nofollow"><h1>Page not found.</h1>'
          : "<h1>Marisa Rivera Art</h1>";
  return new Response(body, { status, headers });
}

function fetcher(mode: "production" | "preview") {
  return async (input: string | URL | Request) => response(new URL(String(input)).pathname, mode);
}

describe("security QA", () => {
  it("passes the success, 404, and private API contract in production", async () => {
    const report = await runSecurityQa({
      baseUrl: "https://marisariveraart.com",
      mode: "production",
      fetcher: fetcher("production"),
    });
    expect(report.passed).toBe(true);
    expect(report.safety).toMatchObject({
      readOnly: true,
      cartMutations: false,
      checkoutRedirectsFollowed: false,
    });
  });

  it("requires runtime noindex and absence of HSTS throughout preview", async () => {
    const report = await runSecurityQa({
      baseUrl: "https://storefront-demo-preview.example.workers.dev",
      mode: "preview",
      fetcher: fetcher("preview"),
    });
    expect(report.passed).toBe(true);
    expect(report.checks.filter((check) => check.name.endsWith("preview noindex"))).toHaveLength(7);
  });

  it("fails on weakened error-response headers or technical leakage", async () => {
    const insecureFetch = async (input: string | URL | Request) => {
      const path = new URL(String(input)).pathname;
      const result = response(path, "production");
      if (path !== "/qa-security-not-found") return result;
      const headers = new Headers(result.headers);
      headers.delete("x-frame-options");
      return new Response("TypeError: token=secret\n    at async handler", { status: 404, headers });
    };
    const report = await runSecurityQa({
      baseUrl: "https://marisariveraart.com",
      mode: "production",
      fetcher: insecureFetch,
    });
    expect(report.passed).toBe(false);
    expect(report.checks).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "/qa-security-not-found: baseline security headers", passed: false }),
      expect.objectContaining({ name: "/qa-security-not-found: no stack, secret, or checkout URL leakage", passed: false }),
    ]));
  });
});

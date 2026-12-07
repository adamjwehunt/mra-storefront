import { describe, expect, it } from "vitest";
import { auditHsts, auditSecurityHeaders } from "./deployed-smoke.mjs";

function secureHeaders(overrides: Record<string, string> = {}) {
  return new Headers({
    "content-security-policy": "base-uri 'self'; frame-ancestors 'none'; object-src 'none'",
    "permissions-policy": "camera=(), geolocation=(), microphone=()",
    "referrer-policy": "strict-origin-when-cross-origin",
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    ...overrides,
  });
}

describe("deployed smoke security header audits", () => {
  it("accepts the complete baseline header set", () => {
    expect(auditSecurityHeaders(secureHeaders())).toEqual({
      passed: true,
      detail: "5 required headers present",
    });
  });

  it("reports missing or changed baseline headers", () => {
    const headers = secureHeaders({ "x-frame-options": "SAMEORIGIN" });
    headers.delete("permissions-policy");

    const result = auditSecurityHeaders(headers);

    expect(result.passed).toBe(false);
    expect(result.detail).toContain("permissions-policy=missing");
    expect(result.detail).toContain("x-frame-options=SAMEORIGIN");
  });

  it("requires HSTS on the public apex and www hosts", () => {
    const headers = secureHeaders({ "strict-transport-security": "max-age=31536000" });

    expect(auditHsts(headers, "marisariveraart.com").passed).toBe(true);
    expect(auditHsts(headers, "www.marisariveraart.com").passed).toBe(true);
  });

  it("requires HSTS to remain absent on preview hosts", () => {
    expect(auditHsts(secureHeaders(), "storefront-demo.example.workers.dev").passed).toBe(true);
    expect(
      auditHsts(
        secureHeaders({ "strict-transport-security": "max-age=31536000" }),
        "storefront-demo.example.workers.dev",
      ).passed,
    ).toBe(false);
  });
});

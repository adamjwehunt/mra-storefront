import { describe, expect, it } from "vitest";
import { isNoindexDeployment } from "./deploy-visibility";

describe("preview noindex switch", () => {
  it("trips on the explicit flag and on non-production Vercel environments", () => {
    expect(isNoindexDeployment({})).toBe(false);
    expect(isNoindexDeployment({ SITE_NOINDEX: "1" })).toBe(true);
    expect(isNoindexDeployment({ SITE_NOINDEX: "true" })).toBe(true);
    expect(isNoindexDeployment({ VERCEL_ENV: "preview" })).toBe(true);
    expect(isNoindexDeployment({ VERCEL_ENV: "development" })).toBe(true);
    expect(isNoindexDeployment({ VERCEL_ENV: "production" })).toBe(false);
  });
});

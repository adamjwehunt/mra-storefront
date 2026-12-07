import policyConfig from "@/config/commerce-policies.json";
import { describe, expect, it } from "vitest";
import { policyFooterLinks, validatePolicyManifest } from "./policies";

describe("commerce policy footer links", () => {
  it("checks in site-hosted, approved policies that point at the on-site /policies routes", () => {
    expect(validatePolicyManifest(policyConfig).errors).toEqual([]);
    expect(policyFooterLinks()).toEqual([
      { kind: "shipping", label: "Shipping", url: "/policies/shipping" },
      { kind: "returns", label: "Returns", url: "/policies/returns" },
      { kind: "privacy", label: "Privacy", url: "/policies/privacy" },
      { kind: "terms", label: "Terms", url: "/policies/terms" },
    ]);
  });

  it("publishes no link until policy content is both approved and published", () => {
    const unpublished = { ...policyConfig, hosting: "undecided", policies: Object.fromEntries(Object.keys(policyConfig.policies).map((kind) => [kind, { state: "missing", published: false, url: null }])) };
    expect(policyFooterLinks(unpublished)).toEqual([]);
  });

  it("models missing, draft, and approved states and publishes only a valid approved policy", () => {
    const manifest = {
      version: 1,
      hosting: "site",
      policies: {
        privacy: { state: "approved", published: true, url: "/privacy" },
        terms: { state: "draft", published: false, url: null },
        shipping: { state: "missing", published: false, url: null },
        returns: { state: "approved", published: false, url: null },
      },
    };
    expect(validatePolicyManifest(manifest).errors).toEqual([]);
    expect(policyFooterLinks(manifest)).toEqual([
      { kind: "privacy", label: "Privacy", url: "/privacy" },
    ]);
  });

  it("fails closed on draft publication, unsafe URLs, or hosting mismatches", () => {
    const invalid = {
      version: 1,
      hosting: "site",
      policies: {
        privacy: { state: "draft", published: true, url: "/privacy" },
        terms: { state: "approved", published: true, url: "https://shop.example/policies/terms" },
        shipping: { state: "missing", published: false, url: null },
        returns: { state: "approved", published: true, url: "javascript:alert(1)" },
      },
    };
    expect(validatePolicyManifest(invalid).errors).toEqual(expect.arrayContaining([
      "privacy draft policy cannot be published or have a URL",
      "terms site-hosted URL must be site-relative",
      "returns configured policy requires a safe URL",
    ]));
    expect(policyFooterLinks(invalid)).toEqual([]);
  });
});

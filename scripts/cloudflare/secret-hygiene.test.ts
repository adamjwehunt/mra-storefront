import { describe, expect, it } from "vitest";
import { stripSecretsFromEnvModule } from "./strip-baked-secrets.mjs";
import { scanTextForSecrets } from "./scan-worker-secrets.mjs";
import { SECRET_ENV_NAMES } from "./secret-env-names.mjs";

const SAMPLE_TOKEN = `shpat_${"0".repeat(32)}`;

describe("strip-baked-secrets", () => {
  it("removes every secret env from all modes but keeps non-secret vars", () => {
    const source = [
      `export const production = {"SHOPIFY_STORE_DOMAIN":"x.myshopify.com","SHOPIFY_STOREFRONT_PRIVATE_ACCESS_TOKEN":"${SAMPLE_TOKEN}"};`,
      `export const development = {"SHOPIFY_STOREFRONT_PRIVATE_ACCESS_TOKEN":"${SAMPLE_TOKEN}"};`,
      `export const test = {};`,
    ].join("\n");
    const { output, removed } = stripSecretsFromEnvModule(source);
    expect(removed).toBe(2);
    expect(output).toContain('"SHOPIFY_STORE_DOMAIN":"x.myshopify.com"');
    for (const name of SECRET_ENV_NAMES) expect(output).not.toContain(name);
    expect(output).not.toContain(SAMPLE_TOKEN);
  });

  it("is a no-op when no secret keys are present", () => {
    const source = `export const production = {"CATALOG_SOURCE":"auto"};`;
    const { output, removed } = stripSecretsFromEnvModule(source);
    expect(removed).toBe(0);
    expect(output).toContain('"CATALOG_SOURCE":"auto"');
  });
});

describe("scan-worker-secrets", () => {
  it("flags a Shopify token value anywhere in the text", () => {
    expect(scanTextForSecrets(`const t = "${SAMPLE_TOKEN}";`)).toHaveLength(1);
    expect(scanTextForSecrets(`const t = "shpss_${"0".repeat(32)}";`)).toHaveLength(1);
  });

  it("flags a secret env assigned a non-empty value", () => {
    expect(scanTextForSecrets('SHOPIFY_STOREFRONT_PRIVATE_ACCESS_TOKEN":"live-value"')).not.toHaveLength(0);
  });

  it("passes clean output and an empty secret assignment", () => {
    expect(scanTextForSecrets('export const production = {"SHOPIFY_STORE_DOMAIN":"x.myshopify.com"};')).toHaveLength(0);
    expect(scanTextForSecrets('SHOPIFY_STOREFRONT_PRIVATE_ACCESS_TOKEN":""')).toHaveLength(0);
  });
});

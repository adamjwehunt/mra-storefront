// Environment variable names that are secrets and must NEVER be baked into the
// deployed Worker bundle. They are supplied only at runtime via Cloudflare
// Worker secrets (`wrangler secret put <NAME>`), or via a local `.dev.vars`
// file for `wrangler dev`. The strip and scan build steps enforce this.
export const SECRET_ENV_NAMES = ["SHOPIFY_STOREFRONT_PRIVATE_ACCESS_TOKEN"];

// Token value prefixes that must never appear anywhere in the Worker output.
// (Shopify storefront/admin access tokens.) Used by the secret scanner.
export const SECRET_VALUE_PATTERNS = [/shpat_[0-9a-f]{16,}/i, /shpss_[0-9a-f]{16,}/i, /shpca_[0-9a-f]{16,}/i];

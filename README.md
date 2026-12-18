# Marisa Rivera Art storefront

**Live:** [marisariveraart.com](https://marisariveraart.com)

The code behind [marisariveraart.com](https://marisariveraart.com): a custom
headless Shopify storefront and portfolio for the independent artist Marisa
Rivera. It uses Next.js, React and TypeScript, and runs
on Cloudflare Workers.

> A public copy of a private production repository: placeholder artwork, no
> account configuration or internal docs, and demo products so it runs without
> Shopify.

## Purpose

Marisa needed her own site: a portfolio that leads with the art, and a shop
backed by her Shopify catalog. Shopify stays the system of record. This app only
reads the catalog and manages carts.

## Status

- **Live** at marisariveraart.com. Checkout is on, enabled after a supervised
  test order.
- **This copy** has checkout off (`CHECKOUT_ENABLED` is `"false"` in
  [`wrangler.jsonc`](wrangler.jsonc)) and uses placeholder Cloudflare IDs and
  domains, so it can't deploy anywhere real.
- Launch gates for payments, shipping and tax review are kept as data in
  [`src/config/commerce-launch-gates.json`](src/config/commerce-launch-gates.json).

## Run it

Requires Node 22+ (CI uses 22) and pnpm (`corepack enable`). No accounts or
environment variables are needed. With no Shopify token, `CATALOG_SOURCE=auto`
serves the demo catalog in [`fixture.ts`](src/lib/catalog/fixture.ts).

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

The same checks CI runs ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)):

```bash
pnpm lint
pnpm typecheck
pnpm test                      # Vitest: 78 files, 503 tests
pnpm images:check-derivatives  # generated image sizes match their sources
pnpm build
```

To read a real Shopify catalog, copy [`.env.example`](.env.example) to
`.env.local` and fill in a Storefront API token. It is a server-only token: never
use an Admin token, and never give it a `NEXT_PUBLIC_` prefix.

`scripts/qa/` has more checks (accessibility, SEO, security headers, layout shift,
checkout readiness). Most of them need a running server or a deployed URL; see the
`qa:*` scripts in [`package.json`](package.json).

## How it fits together

![Architecture: browser to one Cloudflare Worker running Next.js; routes use catalog, cart, checkout and image libraries, which talk to Shopify's Storefront API, checkout and CDN](docs/architecture.svg)

- **Routes** in [`src/app`](src/app) are server components. The cart uses server
  actions; checkout is a same-origin `POST` to
  [`/api/checkout`](src/app/api/checkout/route.ts).
- **[`src/middleware.ts`](src/middleware.ts)** runs first. It rejects scanner
  probes cheaply, redirects `www` to the apex, and marks preview deploys
  `noindex`.
- **The catalog** sits behind a small adapter contract
  ([`src/lib/catalog/types.ts`](src/lib/catalog/types.ts)). Pages never see
  Shopify's GraphQL shapes, so tests and local development use fixtures.
- **Caching:** catalog reads and ISR renders are stored in Workers KV through
  OpenNext ([`open-next.config.ts`](open-next.config.ts)), with a separate
  namespace for preview and production.

## Where to start reading

1. **[`src/lib/catalog/products-loader.ts`](src/lib/catalog/products-loader.ts)**
   (43 lines). This is the cached catalog read that every listing page uses. It
   shows the cache boundary and how an outage becomes a page state. Then read
   [`src/lib/catalog/index.ts`](src/lib/catalog/index.ts) to see how the adapter
   is chosen.
2. **[`src/lib/checkout/config.ts`](src/lib/checkout/config.ts)** with
   **[`src/app/api/checkout/route.ts`](src/app/api/checkout/route.ts)**. This is
   the one place money moves, and it is written to fail closed. The tests next to
   it read like a spec.
3. **[`src/lib/cart/service.ts`](src/lib/cart/service.ts)** (42 lines). The cart
   rules, independent of Shopify, including expired-cart recovery. The adapter it
   calls is [`src/lib/cart/shopify.ts`](src/lib/cart/shopify.ts).

## Build slices

The work was scoped up front with written rules for the coding agent (Claude
Code): Storefront reads and carts only, no Admin credentials in the code, and no
Shopify Admin changes without the owner's approval. Business decisions such as
checkout, domain and taxonomy were written up for approval rather than decided in
code. Every change goes through unit tests and CI, and deployed checks run
against a preview before production.

### 1. A catalog cache that never caches an outage

**What became possible:** catalog pages render from cache instead of calling
Shopify on every request, and a Shopify outage shows a friendly "unavailable"
state without being stored as the catalog.

**Decision:** OpenNext's default cache is a silent no-op, so every request hit
Shopify. Workers KV is bound instead (better than R2 for many small reads), with
separate namespaces so a preview can't touch production's pages. Failed reads
throw *inside* the cache boundary, so they are never stored.

**How it was checked:**
[`product-loader.test.ts`](src/lib/catalog/product-loader.test.ts) covers outages
not being cached and malformed handles never reaching Shopify.
[`cache-keys.test.ts`](src/lib/catalog/cache-keys.test.ts) pins the key format, and
[`check-bindings.test.ts`](scripts/cloudflare/check-bindings.test.ts) fails if the
two environments share a namespace.

### 2. Checkout that fails closed

**What became possible:** customers can pay through Shopify checkout. The handoff
was built and tested while switched off, so turning it on was a reviewed flag
change, not new code written under launch pressure.

**Decision:** "off" is enforced by code, not by missing code. Only the exact
string `"true"` enables it, and preview deployments refuse it anyway. The route is
`POST`-only, same-origin, and 404 while disabled. The checkout URL must be HTTPS
on one allowed host (no open redirects), and the server answers with a 303 so it
never reaches the browser.

**How it was checked:** [`config.test.ts`](src/lib/checkout/config.test.ts) covers
the flag, preview refusal, lookalike hosts and non-HTTPS URLs, and
[`route.test.ts`](src/app/api/checkout/route.test.ts) covers the route.
[`checkout-readiness.mjs`](scripts/qa/checkout-readiness.mjs) checks a deployed
preview for leaked checkout links without placing an order. Checkout went live
after a supervised test order.

### 3. Images that resize on Workers

**What became possible:** visitors download images sized for their screen instead
of full originals.

**Decision:** `/_next/image` doesn't resize on Cloudflare Workers. A
[custom loader](src/lib/images/loader.ts) asks Shopify's CDN for the right width
and picks pre-built sizes for local images. Anything it doesn't recognize passes
through unchanged, so the worst case is a full-size image, never a broken one.

**How it was checked:** [`loader.test.ts`](src/lib/images/loader.test.ts) covers
width rewriting, host matching and never upscaling, and CI checks that generated
files match their sources. Measured on the shop page, page weight dropped from
about 20.8 MB to 1.7 MB.

## Layout

```text
src/app/          Routes, server actions and API handlers
src/components/   UI
src/lib/          Catalog, cart, checkout, images, SEO
src/config/       Commerce policies and launch gates, as data
scripts/qa/       Accessibility, performance, SEO, security and smoke checks
scripts/cloudflare/  Binding checks and secret scanning for the Worker bundle
docs/             This README's diagram
```

## Rights

Copyright © Adam Wehunt. No license to reuse. The Marisa
Rivera Art name and artwork belong to Marisa Rivera.

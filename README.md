# Marisa Rivera Art storefront

The code behind [marisariveraart.com](https://marisariveraart.com): a custom
headless Shopify storefront and portfolio for an independent artist, built with
Next.js, React and TypeScript and running on Cloudflare Workers.

**[Visit the live site →](https://marisariveraart.com)**

> This is a public copy of a private production repo. The artwork is replaced
> with generated placeholders, and account configuration and internal docs are
> removed. The catalog falls back to demo products, so it runs without a Shopify
> account.

## Run it

Requires Node 22+ and pnpm (`corepack enable`).

```bash
pnpm install
pnpm dev
```

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Decisions worth a look

**An outage never becomes the cached catalog.** Failed Shopify reads throw inside
the cache boundary, so they aren't stored, and become a friendly "unavailable"
state outside it. → [`products-loader.ts`](src/lib/catalog/products-loader.ts)

**Checkout fails closed.** A flag alone can't turn it on: preview deployments
refuse it, and the handoff URL must be HTTPS on one expected host before a
customer is redirected. → [`config.ts`](src/lib/checkout/config.ts),
[`route.ts`](src/app/api/checkout/route.ts)

**Expired carts recover themselves.** Adding to a cart that Shopify has dropped
creates a new one with that item, rather than showing an error.
→ [`service.ts`](src/lib/cart/service.ts)

**Image priority follows measurement.** The largest image above the fold differs
between desktop and mobile. The gallery preloads one and eager-loads both.
→ [`portfolio-layout.ts`](src/lib/portfolio-layout.ts)

**Shopify sits behind an adapter.** Pages depend on a small catalog contract, so
tests and local development use fixtures. → [`src/lib/catalog`](src/lib/catalog)

## Layout

```text
src/app/          Routes, server actions and API handlers
src/components/   UI
src/lib/          Catalog, cart, checkout, images and SEO
scripts/qa/       Accessibility, performance, SEO and smoke checks
```

## Rights

Copyright © Adam Wehunt. Shared for review, with no license to reuse. The Marisa
Rivera Art name and artwork belong to Marisa Rivera.

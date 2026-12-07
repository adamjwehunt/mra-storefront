import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CatalogState } from "@/components/catalog-state";
import { ProductDetailExperience } from "@/components/product-detail-experience";
import { ProductGrid } from "@/components/product-grid";
import { displayProductTitle, getProductMerchandiseCategory, stripSizeFromTitle, type CatalogProduct } from "@/lib/catalog";
import { gridProduct } from "@/lib/catalog/grid-product";
import { getProductsForRoute } from "@/lib/catalog/products-loader";
import { selectRelatedProducts } from "@/lib/catalog/related-products";
import { buildMerchantReturnPolicy, buildShippingDetails } from "@/lib/merchant-policy";
import { unstable_cache } from "next/cache";
import { getProductForRoute } from "@/lib/catalog/product-loader";
import { SITE_NAME, absoluteUrl, jsonLd, plainTextFromHtml } from "@/lib/site";
import { checkoutStatus } from "@/lib/checkout/config";
import { formatOfferPrice, pageMetadata, productPageTitle, socialImageFor } from "@/lib/seo";
import { cleanMetaSourceText, metaDescriptionFromText, truncateAtSentence } from "@/lib/seo-description";
import { removeEtsyLinks, removeSizeListingSentences } from "@/lib/catalog/product-description";

// Rendered on demand and cached, then refreshed in the background. Product
// pages take no search params and no cookies, so the rendered HTML is identical
// for every visitor. Next only accepts a literal here — this must stay equal to
// PRODUCTS_REVALIDATE_SECONDS, which route-cache-policy.test.ts enforces.
export const revalidate = 300;

// How long an outage fallback may be served before the next request re-renders.
const OUTAGE_REVALIDATE_SECONDS = 1;

// Intentionally empty: the build must not depend on Shopify being reachable, and
// the catalog changes independently of deploys. Declaring the hook is what opts
// the segment into the incremental cache — each handle is rendered once on first
// request, then served from cache and refreshed in the background.
export function generateStaticParams() {
  return [] as { handle: string }[];
}

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const handle = (await params).handle;
  const result = await getProductForRoute(handle);
  const product = result.product;
  if (!product) {
    // A missing product must respond 404 before the loading shell streams a 200.
    if (result.status !== "unavailable") notFound();
    return { title: "Product", robots: { index: false, follow: false } };
  }
  const sourceTitle = stripSizeFromTitle(product.seo.title?.trim() || displayProductTitle(product));
  const title = productPageTitle(sourceTitle);
  const description = productMetaDescription(product);

  return pageMetadata({
    title,
    description,
    path: `/products/${product.handle}`,
    image: socialImageFor(product.featuredImage ?? product.images[0] ?? null),
  });
}

/** Meta description: listing boilerplate removed, cut at a sentence, size line added when too short. */
export function productMetaDescription(product: CatalogProduct) {
  const source = product.seo.description?.trim() || plainTextFromHtml(removeSizeListingSentences(product.descriptionHtml || product.description));
  return metaDescriptionFromText(plainTextFromHtml(source), product.variants);
}

/** The detail experience is a client component, so what it receives is serialized into the page payload: send descriptions with marketplace links already removed. */
export function productForClient(product: CatalogProduct): CatalogProduct {
  return { ...product, description: removeEtsyLinks(product.description), descriptionHtml: removeEtsyLinks(product.descriptionHtml) };
}

export function buildProductJsonLd(product: CatalogProduct, checkoutEnabled: boolean = checkoutStatus().enabled) {
  const canonicalUrl = absoluteUrl(`/products/${product.handle}`);
  const description = truncateAtSentence(cleanMetaSourceText(plainTextFromHtml(removeSizeListingSentences(product.descriptionHtml || product.description))), 500);
  const images = product.images.map((image) => image.url).filter(Boolean);
  const amounts = product.variants.map((variant) => Number(variant.price.amount)).filter((amount) => Number.isFinite(amount));
  // Availability is only claimed while buyers can actually purchase; with
  // checkout off, the page must not advertise InStock.
  const availability = checkoutEnabled ? `https://schema.org/${product.availableForSale ? "InStock" : "OutOfStock"}` : null;
  const returnPolicy = buildMerchantReturnPolicy(product);
  const offers = amounts.length
    ? {
        "@type": "AggregateOffer",
        priceCurrency: product.variants[0].price.currencyCode,
        lowPrice: formatOfferPrice(Math.min(...amounts)),
        highPrice: formatOfferPrice(Math.max(...amounts)),
        offerCount: product.variants.length,
        url: canonicalUrl,
        ...(availability ? { availability } : {}),
        shippingDetails: buildShippingDetails(),
        ...(returnPolicy ? { hasMerchantReturnPolicy: returnPolicy } : {}),
      }
    : null;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: displayProductTitle(product),
    url: canonicalUrl,
    ...(description ? { description } : {}),
    ...(images.length ? { image: images } : {}),
    brand: { "@type": "Organization", name: SITE_NAME },
    ...(offers ? { offers } : {}),
  };
}

/** Shop > Category > Product trail, shared by the visible breadcrumb and the BreadcrumbList JSON-LD. The category is omitted for products outside the merchandise categories. */
export function productBreadcrumbTrail(product: CatalogProduct) {
  const category = getProductMerchandiseCategory(product);
  return [
    { name: "Shop", href: "/shop" },
    ...(category ? [{ name: category.title, href: `/${category.handle}` }] : []),
    { name: displayProductTitle(product), href: `/products/${product.handle}` },
  ];
}

// Breadcrumbs are a Google rich result; the trail matches the visible one.
export function buildBreadcrumbJsonLd(product: CatalogProduct) {
  const trail = [{ name: "Home", href: "/" }, ...productBreadcrumbTrail(product)];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, index) => ({ "@type": "ListItem", position: index + 1, name: crumb.name, item: absoluteUrl(crumb.href) })),
  };
}

export function ProductBreadcrumb({ product }: { product: CatalogProduct }) {
  const trail = productBreadcrumbTrail(product);
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      <ol>
        {trail.map((crumb, index) => index === trail.length - 1
          ? <li key={crumb.href} aria-current="page">{crumb.name}</li>
          : <li key={crumb.href}><Link href={crumb.href}>{crumb.name}</Link></li>)}
      </ol>
    </nav>
  );
}

const outageRevalidateMarker = unstable_cache(async () => null, ["product-page-outage-marker"], { revalidate: OUTAGE_REVALIDATE_SECONDS });

export default async function ProductPage({ params }: { params: Promise<{ handle: string }> }) {
  const result = await getProductForRoute((await params).handle);
  if (result.status === "unavailable") {
    // A Shopify outage must never be frozen into the route cache. Dynamic APIs
    // (connection, noStore) throw DYNAMIC_SERVER_USAGE during an ISR render
    // under `next start`, answering 500. Instead, cap this render's revalidate
    // window: a page's ISR lifetime is the minimum over every cached read it
    // makes, so a one-second no-op read shortens the outage page to one second.
    await outageRevalidateMarker();
    return <section className="shell page-section"><CatalogState kind="unavailable" message={result.message} /></section>;
  }
  const product = result.product;
  if (!product) notFound();

  // Same cached catalog read the shop pages use. During an outage the row is
  // skipped and the page's ISR window is capped so it refreshes within a second.
  const catalog = await getProductsForRoute();
  if (catalog.status === "unavailable") await outageRevalidateMarker();
  const related = catalog.status === "ready" ? selectRelatedProducts(product, catalog.products).map(gridProduct) : [];

  const productJsonLd = buildProductJsonLd(product);
  const breadcrumbJsonLd = buildBreadcrumbJsonLd(product);

  return (
    <article className="shell detail-page">
      <ProductBreadcrumb product={product} />
      <ProductDetailExperience product={productForClient(product)} />
      {related.length > 0 && (
        <section className="related-products" aria-labelledby="related-products-heading">
          <h2 id="related-products-heading">More from the shop</h2>
          <ProductGrid products={related} className="product-grid--related" label="More from the shop" />
        </section>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(productJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbJsonLd) }} />
    </article>
  );
}

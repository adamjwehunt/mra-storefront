import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CatalogState } from "@/components/catalog-state";
import { getPolicyForRoute, isPolicyKind } from "@/lib/catalog/policy-loader";
import { pageMetadata } from "@/lib/seo";

// Rendered per request over the hourly-cached Storefront read (see policy-loader).
// Deliberately not ISR: a Shopify outage renders a friendly fallback, and an ISR
// route cannot keep that fallback out of its own cache without erroring. The data
// cache holds the policies for POLICY_REVALIDATE_SECONDS and never stores an outage.

const FALLBACK_TITLES = { shipping: "Shipping Policy", returns: "Refund Policy", privacy: "Privacy Policy", terms: "Terms of Service" } as const;

export async function generateMetadata({ params }: { params: Promise<{ kind: string }> }): Promise<Metadata> {
  await connection();
  const kind = (await params).kind;
  // Unknown or missing policies must 404 before any shell streams a 200.
  if (!isPolicyKind(kind)) notFound();
  const result = await getPolicyForRoute(kind);
  if (!result.policy) {
    if (result.status !== "unavailable") notFound();
    return { title: FALLBACK_TITLES[kind], robots: { index: false, follow: false } };
  }
  return pageMetadata({
    title: FALLBACK_TITLES[kind],
    description: `${FALLBACK_TITLES[kind]} for Marisa Rivera Art.`,
    path: `/policies/${kind}`,
  });
}

export default async function PolicyPage({ params }: { params: Promise<{ kind: string }> }) {
  await connection();
  const kind = (await params).kind;
  if (!isPolicyKind(kind)) notFound();
  const result = await getPolicyForRoute(kind);
  if (result.status === "unavailable") {
    return <section className="shell page-section"><CatalogState kind="unavailable" title="Policy temporarily unavailable." message="This page could not be loaded. Please try again in a few minutes." /></section>;
  }
  if (!result.policy) notFound();
  return <article className="shell page-section policy-page">
    <h1>{result.policy.title}</h1>
    {/* Merchant-authored Shopify HTML: same trust level as product descriptionHtml. */}
    <div className="policy-body" dangerouslySetInnerHTML={{ __html: result.policy.body }} />
  </article>;
}

import type { Metadata } from "next";
import Link from "next/link";
import { PortfolioViewer } from "@/components/portfolio-viewer";
import { getArtwork, portfolio } from "@/lib/portfolio";
import { pageMetadata } from "@/lib/seo";

export function generateStaticParams() { return portfolio.map(({ slug }) => ({ slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const artwork = getArtwork((await params).slug);
  return artwork
    ? pageMetadata({ title: artwork.title, description: artwork.description, path: `/work/${artwork.slug}`, image: artwork.image ? { url: artwork.image, alt: artwork.alt } : undefined })
    : { title: "Work", robots: { index: false } };
}

export default async function WorkDetail({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const artwork = getArtwork(slug);
  if (!artwork) return <section className="shell page-section"><h1>Artwork not found</h1><Link className="text-link" href="/work">Back to work</Link></section>;
  return <PortfolioViewer artwork={artwork} artworks={portfolio} />;
}

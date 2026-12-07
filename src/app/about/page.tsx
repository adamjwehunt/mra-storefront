import type { Metadata } from "next";
import Image from "next/image";
import { aboutArtwork } from "@/lib/artwork/placements";
import { pageMetadata } from "@/lib/seo";

export function generateMetadata(): Metadata {
  const artwork = aboutArtwork();
  return pageMetadata({
    title: "About Marisa Rivera",
    description: "Meet Marisa Rivera, the artist behind Marisa Rivera Art: digital illustration made with Procreate, inspired by trees, treats and kindness.",
    path: "/about",
    image: artwork?.image ? { url: artwork.image, alt: artwork.alt } : undefined,
  });
}

export default function AboutPage() {
  const artwork = aboutArtwork();

  return <section className="shell reference-page about-page">
    <div className="reference-page__images" aria-label="Selected artwork">
      {artwork?.image && <div className="reference-artwork reference-artwork--portrait"><Image src={artwork.image} alt={artwork.alt} fill priority fetchPriority="high" sizes="(max-width: 700px) 80vw, 470px" /></div>}
    </div>
    <div className="reference-page__copy"><h1 className="sr-only">About Marisa Rivera</h1><p>Demo biography. The production site carries the artist’s own words here.</p></div>
  </section>;
}

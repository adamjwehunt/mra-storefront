import type { Metadata } from "next";
import Image from "next/image";
import { BrandIcon } from "@/components/brand-icon";
import { contactArtworks } from "@/lib/artwork/placements";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Contact",
  description: "Get in touch with Marisa Rivera for enquiries about her art, or just to say hi.",
  path: "/contact",
});

export default function ContactPage() {
  const artworks = contactArtworks();

  return <section className="shell reference-page contact-page">
    <div className="contact-page__stack" aria-label="Selected artwork">
      {artworks.slice(0, 1).map((artwork) => artwork.image && <div className="reference-artwork contact-placeholder" key={artwork.slug}><Image src={artwork.image} alt={artwork.alt} fill priority fetchPriority="high" sizes="(max-width: 700px) calc(100vw - 2.5rem), 463px" /></div>)}
      <div className="reference-page__copy"><h1 className="sr-only">Contact</h1><p>Thanks for stopping by! For any enquiries or just to say hi, you can contact me at: <a href="mailto:hello@example.com"><strong>hello@example.com</strong></a></p><a className="icon-link" href="https://www.instagram.com/marisariveraart/" target="_blank" rel="noreferrer" aria-label="Instagram"><BrandIcon name="instagram" size={21} /></a></div>
      {artworks.slice(1, 3).map((artwork) => artwork.image && <div className="reference-artwork contact-placeholder" key={artwork.slug}><Image src={artwork.image} alt={artwork.alt} fill sizes="(max-width: 700px) calc(100vw - 2.5rem), 463px" /></div>)}
    </div>
  </section>;
}

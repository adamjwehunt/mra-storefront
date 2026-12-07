"use client";

import Image from "next/image";
import Link from "next/link";
import type { Artwork } from "@/lib/portfolio";
import { markViewerOrigin } from "@/lib/client-navigation";
import { editorialGridSlot, editorialImageSizes, isEagerArtwork, isLcpArtwork } from "@/lib/portfolio-layout";

const derivativeSuffix = /-\d+w$/;
const datedFilename = /-(\d{4})-(\d{2})-(\d{2})$/;

export function artworkOverlayMetadata(artwork: Artwork) {
  const filename = decodeURIComponent(artwork.image?.split("/").pop() ?? artwork.slug);
  const stem = filename.replace(/\.[^.]+$/, "").replace(derivativeSuffix, "");
  const dateParts = stem.match(datedFilename);
  const titleStem = stem.replace(datedFilename, "").replace(/\blet-s\b/gi, "let's");
  const title = titleStem
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ") || artwork.title;
  const date = dateParts
    ? new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${dateParts[1]}-${dateParts[2]}-${dateParts[3]}T00:00:00Z`))
    : artwork.year;
  return { title, date };
}

export function PortfolioGrid({ artworks, gallery = false }: { artworks: Artwork[]; gallery?: boolean }) {
  return (
    <section className={`portfolio-grid${gallery ? " portfolio-grid--gallery" : ""}`} aria-label="Selected work">
      {artworks.map((artwork, index) => {
        const slot = editorialGridSlot(index);
        const overlay = artworkOverlayMetadata(artwork);
        return (
        <Link key={artwork.slug} data-layout-slot={gallery ? slot : undefined} className={`art-tile art-tile--${artwork.orientation}`} href={`/work/${artwork.slug}`} onClick={markViewerOrigin} aria-label={gallery ? `View ${artwork.title}` : undefined}>
          <div className="art-tile__image">
            {artwork.image ? <Image
              src={artwork.image}
              alt={artwork.alt}
              fill
              // index 0: the single high-priority preload (desktop LCP, topmost).
              // index 1: eager, no preload — the mobile LCP, which must not lazy-load.
              // index >= 2: lazy (below the mobile fold). See portfolio-layout.ts.
              priority={gallery && isLcpArtwork(index)}
              fetchPriority={gallery && isLcpArtwork(index) ? "high" : undefined}
              loading={gallery && !isLcpArtwork(index) ? (isEagerArtwork(index) ? "eager" : "lazy") : undefined}
              sizes={gallery ? editorialImageSizes(slot) : "(max-width: 700px) 100vw, 50vw"}
            /> : <span className="art-tile__mock" role="img" aria-label={artwork.alt} />}
            {gallery && <span className="art-tile__overlay" aria-hidden="true"><span className="art-tile__overlay-title">{overlay.title}</span><span className="art-tile__overlay-date">{overlay.date}</span></span>}
          </div>
          {!gallery && <div className="art-tile__caption"><span>{artwork.title}</span><span>{artwork.approvalStatus === "temporary" ? "Temporary" : artwork.year}</span></div>}
        </Link>
      );})}
    </section>
  );
}

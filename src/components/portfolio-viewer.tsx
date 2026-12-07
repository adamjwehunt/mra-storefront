"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import type { Artwork } from "@/lib/portfolio";
import { consumeViewerOrigin } from "@/lib/client-navigation";

const SWIPE_THRESHOLD_PX = 40;

export function PortfolioViewer({ artwork, artworks }: { artwork: Artwork; artworks: Artwork[] }) {
  const router = useRouter();
  const pointerStart = useRef<number | null>(null);
  const index = artworks.findIndex((item) => item.slug === artwork.slug);
  const previous = artworks[(index - 1 + artworks.length) % artworks.length];
  const next = artworks[(index + 1) % artworks.length];

  // Browsing artworks replaces the history entry so closing returns to the
  // grid the user came from, with the browser restoring scroll position.
  const visit = useCallback((slug: string) => router.replace(`/work/${slug}`), [router]);
  const close = useCallback(() => {
    if (consumeViewerOrigin()) router.back();
    else router.push("/");
  }, [router]);

  useEffect(() => {
    router.prefetch(`/work/${previous.slug}`);
    router.prefetch(`/work/${next.slug}`);
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "ArrowLeft") visit(previous.slug);
      if (event.key === "ArrowRight") visit(next.slug);
      if (event.key === "Escape") close();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [close, next.slug, previous.slug, router, visit]);

  // One pointer handler covers both gestures: a horizontal swipe navigates by
  // direction; a plain tap navigates by which half of the stage was touched.
  function onPointerUp(event: React.PointerEvent<HTMLElement>) {
    if (pointerStart.current === null) return;
    const travel = event.clientX - pointerStart.current;
    pointerStart.current = null;
    if (Math.abs(travel) >= SWIPE_THRESHOLD_PX) {
      visit(travel < 0 ? next.slug : previous.slug);
      return;
    }
    const bounds = event.currentTarget.getBoundingClientRect();
    const tappedLeftHalf = event.clientX < bounds.left + bounds.width / 2;
    visit(tappedLeftHalf ? previous.slug : next.slug);
  }

  return (
    <article className="shell portfolio-viewer">
      <button type="button" className="portfolio-viewer__close" aria-label="Close artwork viewer" onClick={close}><X size={23} aria-hidden="true" /></button>
      <section className="portfolio-viewer__stage" aria-label={`${artwork.title} viewer`}>
        <button
          type="button"
          className="portfolio-viewer__image"
          aria-label={`Show the next artwork after ${artwork.title}; tap the left half or swipe right for the previous one`}
          onPointerDown={(event) => { pointerStart.current = event.clientX; }}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { pointerStart.current = null; }}
        >
          {artwork.image ? <Image src={artwork.image} alt={artwork.alt} fill sizes="100vw" priority /> : <span className="art-tile__mock" role="img" aria-label={artwork.alt} />}
        </button>
        <div className="portfolio-viewer__footer">
          <div className="portfolio-viewer__caption">
            <h1 className="portfolio-viewer__title">{artwork.title}</h1>
            {artwork.year && <p className="portfolio-viewer__year">{artwork.year}</p>}
          </div>
          <nav className="portfolio-viewer__controls" aria-label="Artwork navigation">
            <button type="button" onClick={() => visit(previous.slug)}>prev</button>
            <span aria-hidden="true">/</span>
            <button type="button" onClick={() => visit(next.slug)}>next</button>
          </nav>
        </div>
      </section>
    </article>
  );
}

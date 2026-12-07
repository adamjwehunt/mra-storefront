"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import { getProductImage, type CatalogImage } from "@/lib/catalog";

type ProductImageGalleryProps = {
  images: CatalogImage[];
  selectedImageUrl?: string | null;
};

export function boundedImageIndex(index: number, imageCount: number) {
  return Math.max(0, Math.min(index, Math.max(0, imageCount - 1)));
}

const IMAGE_SIZES = "(max-width: 700px) calc(100vw - 2.5rem), (max-width: 1100px) 55vw, 466px";

export function ProductImageGallery({ images, selectedImageUrl }: ProductImageGalleryProps) {
  const galleryImages = images.length ? images : [getProductImage(null)];
  const [selectedIndex, setSelectedIndex] = useState(() => Math.max(0, galleryImages.findIndex((image) => image.url === selectedImageUrl)));
  // Loaded/failed URLs; a failed image still unblocks the carousel.
  const [settledUrls, setSettledUrls] = useState<ReadonlySet<string>>(() => new Set());
  // Mounting the hidden slides preloads the exact optimized variants the
  // browser will need, but only after the visible image has finished.
  const [preloading, setPreloading] = useState(false);
  // URL the carousel is waiting on; interaction pauses until it settles.
  const [pendingUrl, setPendingUrl] = useState<string | null>(null);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const hasControls = galleryImages.length > 1;
  const imageLoading = pendingUrl !== null;

  // Uses only functional setters so late native load events with stale closures stay correct.
  function settle(url: string) {
    setSettledUrls((previous) => previous.has(url) ? previous : new Set(previous).add(url));
    setPendingUrl((previous) => previous === url ? null : previous);
    setPreloading(true);
  }

  function select(index: number) {
    if (imageLoading) return;
    const nextIndex = (index + galleryImages.length) % galleryImages.length;
    if (nextIndex === selectedIndex) return;
    const nextUrl = galleryImages[nextIndex].url;
    setPendingUrl(settledUrls.has(nextUrl) ? null : nextUrl);
    setSelectedIndex(nextIndex);
  }

  function onPointerUp(event: React.PointerEvent<HTMLElement>) {
    if (pointerStart.current === null) return;
    const travelX = event.clientX - pointerStart.current.x;
    const travelY = event.clientY - pointerStart.current.y;
    pointerStart.current = null;
    // Vertical page scrolling can include a little horizontal movement. Only
    // treat a deliberate, predominantly horizontal gesture as gallery input.
    if (Math.abs(travelX) < 40 || Math.abs(travelX) <= Math.abs(travelY)) return;
    select(selectedIndex + (travelX < 0 ? 1 : -1));
  }

  return (
    <section
      className="product-image-gallery"
      aria-busy={imageLoading}
      aria-label="Product image gallery"
      aria-keyshortcuts="ArrowLeft ArrowRight Home End"
      role="region"
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") { event.preventDefault(); select(selectedIndex - 1); }
        if (event.key === "ArrowRight") { event.preventDefault(); select(selectedIndex + 1); }
        if (event.key === "Home") { event.preventDefault(); select(0); }
        if (event.key === "End") { event.preventDefault(); select(galleryImages.length - 1); }
      }}
      onPointerDown={(event) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        pointerStart.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { pointerStart.current = null; }}
      tabIndex={0}
    >
      <p className="sr-only" aria-live="polite">Image {selectedIndex + 1} of {galleryImages.length}</p>
      <div className="product-image-gallery__main">
        {galleryImages.map((image, index) => {
          const isSelected = index === selectedIndex;
          if (!isSelected && !preloading) return null;
          return (
            <div className="product-image-gallery__slide" data-active={isSelected} aria-hidden={!isSelected} key={image.url}>
              <Image
                src={image.url}
                alt={image.alt || "Product image."}
                fill
                // Settle from the native element instead of next/image's onLoad:
                // that callback waits on img.decode(), which can stall and would
                // leave the carousel locked.
                ref={(img) => {
                  if (!img) return;
                  if (img.complete && img.naturalWidth > 0) settle(image.url);
                  else img.addEventListener("load", () => settle(image.url), { once: true });
                }}
                onError={() => settle(image.url)}
                priority={index === 0}
                fetchPriority={index === 0 ? "high" : undefined}
                loading={index === 0 ? undefined : "eager"}
                sizes={IMAGE_SIZES}
              />
            </div>
          );
        })}
        {imageLoading && <div className="product-image-gallery__loading loading-dots" role="status" aria-label="Loading image"><i /><i /><i /><span className="sr-only">Loading image</span></div>}
        {hasControls && <>
          <button className="product-image-gallery__arrow product-image-gallery__arrow--previous" type="button" aria-label="Previous image" disabled={imageLoading} onClick={() => select(selectedIndex - 1)}><ChevronLeft size={16} aria-hidden="true" /></button>
          <button className="product-image-gallery__arrow product-image-gallery__arrow--next" type="button" aria-label="Next image" disabled={imageLoading} onClick={() => select(selectedIndex + 1)}><ChevronRight size={16} aria-hidden="true" /></button>
          <div className="product-image-gallery__dots" aria-label="Choose a product image">
            {galleryImages.map((image, index) => <button key={image.url} type="button" aria-label={`Show image ${index + 1} of ${galleryImages.length}`} aria-pressed={index === selectedIndex} disabled={imageLoading} onClick={() => select(index)}><span className="sr-only">Show image {index + 1}</span></button>)}
          </div>
        </>}
      </div>
    </section>
  );
}

export const EDITORIAL_GRID_SLOT_COUNT = 6;

export function editorialGridSlot(index: number) {
  return (index % EDITORIAL_GRID_SLOT_COUNT) + 1;
}

export function editorialImageSizes(slot: number) {
  const desktop = ["61vw", "29vw", "29vw", "32vw", "28vw", "91vw"];
  return `(max-width: 900px) calc(100vw - 2.5rem), ${desktop[slot - 1] ?? "50vw"}`;
}

/**
 * LCP priority for the homepage gallery, resolved by DOM index — never inferred
 * from paint order, which changes by breakpoint.
 *
 * The LCP element differs by viewport: on desktop the slot-1 artwork (index 0,
 * 68%-wide top-left) is largest; on mobile the grid is a single column and
 * PageSpeed measures the SECOND artwork (index 1) as the LCP. Measured on the
 * Moto G Power emulation, index 1 (his-oaks) was the LCP and was
 * `loading="lazy"`, delaying mobile LCP to ~2.9 s.
 *
 * So the first two artworks — the only ones in the mobile fold — both load
 * eagerly, and the single high-priority preload stays on index 0 (the desktop
 * LCP and the topmost image). Exactly one high-priority image and one preload,
 * while the mobile LCP is never lazy-delayed.
 */
export const EAGER_ARTWORK_COUNT = 2;

/** The single artwork that gets fetchpriority=high + a preload. */
export function isLcpArtwork(index: number) {
  return index === 0;
}

/** Above-the-mobile-fold artworks that must not lazy-load. */
export function isEagerArtwork(index: number) {
  return index < EAGER_ARTWORK_COUNT;
}

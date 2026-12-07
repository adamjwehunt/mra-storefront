import { LoadingDots } from "@/components/loading-dots";

// Keeps the dark full-screen viewer chrome during artwork navigation so the
// page never flashes white between images.
export default function WorkViewerLoading() {
  return (
    <article className="shell portfolio-viewer portfolio-viewer--loading" aria-busy="true" aria-label="Loading artwork">
      <div className="portfolio-viewer__stage portfolio-viewer__stage--loading"><LoadingDots label="Loading artwork" /></div>
    </article>
  );
}

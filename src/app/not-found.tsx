import type { Metadata } from "next";
import Link from "next/link";

// Without this file, Next's built-in not-found renders under the root layout and
// inherits its default title — so a missing page announced itself as
// "Home - Marisa Rivera Art" in the browser tab and in analytics.
//
// noindex is kept explicitly: unknown paths under a segment with a loading.tsx
// stream a 200 shell before `notFound()` can set a status, so the meta tag is
// what actually keeps them out of search results.
export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <section className="shell page-section catalog-state">
      <h1>Page not found.</h1>
      <p>That page has moved or never existed. The shop and the artwork are still here.</p>
      <p>
        <Link className="text-link" href="/">Back to work</Link>
        {" · "}
        <Link className="text-link" href="/shop">Visit the shop</Link>
      </p>
    </section>
  );
}

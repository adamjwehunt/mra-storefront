import Link from "next/link";

export function CatalogState({ kind, message, title }: { kind: "empty" | "unavailable"; message?: string; title?: string }) {
  const copy = kind === "empty"
    ? message ?? "No products are currently available."
    : "The shop is temporarily unavailable. Please try again in a few minutes.";
  return <section className="catalog-state" aria-live="polite"><h2>{title ?? (kind === "empty" ? "No products available." : "Shop temporarily unavailable.")}</h2><p>{copy}</p><Link className="text-link" href="/">Back to work</Link></section>;
}

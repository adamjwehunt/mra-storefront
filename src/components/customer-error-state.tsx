"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

type CustomerErrorStateProps = {
  title: string;
  message: string;
  retry?: () => void;
  actionHref?: string;
  actionLabel?: string;
  eyebrow?: string;
};

/** Customer-safe recovery UI for route error boundaries. */
export function CustomerErrorState({
  title,
  message,
  retry,
  actionHref = "/",
  actionLabel = "Back to work",
  eyebrow,
}: CustomerErrorStateProps) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  // A route error replaces the page a visitor was using. Move focus once so
  // keyboard and screen-reader users immediately reach the recovery message.
  useEffect(() => {
    headingRef.current?.focus();
  }, []);

  return (
    <section className="shell page-section catalog-state customer-error-state" role="alert" aria-live="assertive">
      <meta name="robots" content="noindex, nofollow" />
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <h1 ref={headingRef} tabIndex={-1}>{title}</h1>
      <p>{message}</p>
      <div className="customer-error-state__actions">
        {retry && <button type="button" className="text-link" onClick={retry}>Try again</button>}
        <Link className="text-link" href={actionHref}>{actionLabel}</Link>
      </div>
    </section>
  );
}

"use client";

import Link from "next/link";
import { useEffect } from "react";
import type { ComponentProps, MouseEvent } from "react";

/**
 * Next.js skips its scroll-to-top after a link navigation when the new page's first
 * element (the sticky shop category bar) is still inside the viewport, so a new category
 * would open at the old scroll offset. Links that should land at the top record where the
 * click happened; once the location has changed, `useScrollTopAfterNavigation` jumps to 0.
 * Scrolling only after the new route commits keeps the previous history entry's saved
 * position intact, so Back/Forward restoration (a popstate, never a click) is untouched.
 */
const PENDING_TTL_MS = 5000;
let pending: { from: string; at: number } | null = null;

export const locationKey = () => `${window.location.pathname}${window.location.search}`;

/** Pure decision: scroll only when a click is pending, still fresh, and the URL has changed. */
export function shouldScrollTop(pendingClick: { from: string; at: number } | null, currentKey: string, now: number) {
  return Boolean(pendingClick) && now - pendingClick!.at <= PENDING_TTL_MS && pendingClick!.from !== currentKey;
}

/** True for a plain primary-button click that Next will handle as a client-side navigation. */
export function isPlainNavigationClick(event: Pick<MouseEvent, "button" | "metaKey" | "ctrlKey" | "shiftKey" | "altKey" | "defaultPrevented">) {
  return !event.defaultPrevented && event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
}

export function markScrollTopPending() { pending = { from: locationKey(), at: Date.now() }; }

/** Run in a component that re-renders when the route changes (the shop category bar). */
export function useScrollTopAfterNavigation() {
  useEffect(() => {
    if (!pending) return;
    if (Date.now() - pending.at > PENDING_TTL_MS) { pending = null; return; }
    if (!shouldScrollTop(pending, locationKey(), Date.now())) return;
    pending = null;
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  });
}

export function ScrollTopLink({ onClick, ...props }: ComponentProps<typeof Link>) {
  return <Link {...props} onClick={(event) => {
    onClick?.(event);
    if (isPlainNavigationClick(event) && !props.target) markScrollTopPending();
  }} />;
}

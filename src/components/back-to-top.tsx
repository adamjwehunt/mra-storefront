"use client";

import { ChevronUp } from "lucide-react";
import { useEffect, useState } from "react";

// How far the user must scroll in one direction before the button reacts, so
// tiny scroll adjustments never flicker it.
const DIRECTION_THRESHOLD_PX = 160;

export function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    let travelled = 0;
    let lastDirection: "up" | "down" | null = null;

    function onScroll() {
      const y = window.scrollY;
      const direction = y < lastY ? "up" : "down";
      travelled = direction === lastDirection ? travelled + Math.abs(y - lastY) : Math.abs(y - lastY);
      lastDirection = direction;
      lastY = y;

      if (y <= window.innerHeight * 0.5) { setVisible(false); return; }
      if (travelled < DIRECTION_THRESHOLD_PX) return;
      setVisible(direction === "up");
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function scrollToTop() {
    setVisible(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <button type="button" className="back-to-top" data-visible={visible} tabIndex={visible ? 0 : -1} aria-hidden={!visible} aria-label="Back to top" onClick={scrollToTop}>
      <ChevronUp size={20} aria-hidden="true" />
    </button>
  );
}

"use client";

import { Link as LinkIcon, Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BrandIcon } from "./brand-icon";

export function ProductShareControls({ title }: { title: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const updateUrl = window.setTimeout(() => setShareUrl(window.location.href), 0);
    return () => window.clearTimeout(updateUrl);
  }, []);

  useEffect(() => {
    if (!open) return;
    function closeOnOutsidePress(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpen(false);
      trigger.current?.focus();
    }
    document.addEventListener("pointerdown", closeOnOutsidePress);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  async function copyLink() {
    await navigator.clipboard?.writeText(shareUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(title);

  return <div className="product-share" ref={container}>
    <button ref={trigger} className="product-share__trigger" type="button" aria-expanded={open} aria-controls="product-share-options" onClick={() => setOpen((value) => !value)}>
      <Share2 size={16} aria-hidden="true" />
      <span>Share</span>
    </button>
    <div className="product-share__popover" id="product-share-options" data-open={open} aria-hidden={!open} aria-label="Share this artwork">
      <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`} target="_blank" rel="noreferrer" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>
        <BrandIcon name="facebook" />
        <span>Facebook</span>
      </a>
      <a href={`https://bsky.app/intent/compose?text=${encodeURIComponent(`${title} ${shareUrl}`)}`} target="_blank" rel="noreferrer" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>
        <BrandIcon name="bluesky" />
        <span>Bluesky</span>
      </a>
      <a href={`https://pinterest.com/pin/create/button/?url=${encodedUrl}&description=${encodedTitle}`} target="_blank" rel="noreferrer" tabIndex={open ? 0 : -1} onClick={() => setOpen(false)}>
        <BrandIcon name="pinterest" />
        <span>Pinterest</span>
      </a>
      <button type="button" tabIndex={open ? 0 : -1} onClick={copyLink}>
        <LinkIcon size={18} aria-hidden="true" />
        <span>{copied ? "Link copied" : "Copy link"}</span>
      </button>
    </div>
  </div>;
}

import { siBluesky, siEtsy, siFacebook, siInstagram, siPinterest } from "simple-icons";

const icons = {
  bluesky: siBluesky,
  etsy: siEtsy,
  facebook: siFacebook,
  instagram: siInstagram,
  pinterest: siPinterest,
};

export type BrandIconName = keyof typeof icons;

/** Monochrome brand glyph; inherits the surrounding text color. */
export function BrandIcon({ name, size = 18 }: { name: BrandIconName; size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true" focusable="false">
      <path d={icons[name].path} />
    </svg>
  );
}

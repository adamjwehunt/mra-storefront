import type { Metadata } from "next";
import Link from "next/link";
import { PortfolioGrid } from "@/components/portfolio-grid";
import { BackToTop } from "@/components/back-to-top";
import { homePortfolio } from "@/lib/artwork/placements";
import { HOME_TITLE, SITE_DESCRIPTION, SITE_NAME, SITE_OG_IMAGE } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: SITE_NAME, title: HOME_TITLE, description: SITE_DESCRIPTION, url: "/", images: [SITE_OG_IMAGE] },
  twitter: { card: "summary_large_image", title: HOME_TITLE, description: SITE_DESCRIPTION, images: [SITE_OG_IMAGE.url] },
};

export default function Home() {
  return (
    <div className="shell home-work home-work--first">
      <h1 className="sr-only">Illustration and art by Marisa Rivera</h1>
      <PortfolioGrid artworks={homePortfolio()} gallery />
      <p style={{ textAlign: "center", margin: "2rem 0 1rem" }}>
        Spooky-cute cats, ghosts and pumpkins — art prints, stickers and pins.{" "}
        <Link className="text-link" href="/prints">Shop prints →</Link>
      </p>
      <BackToTop />
    </div>
  );
}

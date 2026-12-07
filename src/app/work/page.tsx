import type { Metadata } from "next";
import { PortfolioGrid } from "@/components/portfolio-grid";
import { BackToTop } from "@/components/back-to-top";
import { portfolio } from "@/lib/portfolio";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Work",
  description: "Selected illustration and artwork by Marisa Rivera: spooky-cute scenes of ghosts, pumpkins, skeletons and cozy autumn rooms.",
  path: "/work",
});

export default function WorkPage() {
  return <section className="shell home-work home-work--first work-page"><h1 className="sr-only">Selected work by Marisa Rivera</h1><PortfolioGrid artworks={portfolio} gallery /><BackToTop /></section>;
}

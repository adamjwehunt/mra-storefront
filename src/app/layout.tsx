import type { Metadata } from "next";
import "./globals.css";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeaderClient } from "@/components/site-header-client";
import { HOME_TITLE, SITE_DESCRIPTION, SITE_NAME, SITE_OG_IMAGE, jsonLd, siteUrl } from "@/lib/site";
import { buildSiteJsonLd } from "@/lib/seo";
import { isNoindexDeployment } from "@/lib/deploy-visibility";
import { CRITICAL_CSS } from "./critical-css";

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: {
    default: HOME_TITLE,
    template: "%s | Marisa Rivera Art",
  },
  description: SITE_DESCRIPTION,
  // Pages replace (not merge) openGraph/twitter, so each route sets its own via
  // pageMetadata(); these are the defaults for routes that set none.
  openGraph: { type: "website", siteName: SITE_NAME, title: HOME_TITLE, description: SITE_DESCRIPTION, url: "/", images: [SITE_OG_IMAGE] },
  twitter: { card: "summary_large_image", title: HOME_TITLE, description: SITE_DESCRIPTION, images: [SITE_OG_IMAGE.url] },
  // Preview deployments stay out of search indexes site-wide.
  ...(isNoindexDeployment() ? { robots: { index: false, follow: false } } : {}),
};

// Visible only while focused; the first Tab stop on every page.
const SKIP_LINK_CSS = `.skip-link{position:absolute;left:-9999px;top:0;z-index:100;padding:.6rem .9rem;background:var(--paper,#fff);color:var(--ink,#111);font-size:.9rem;border:2px solid currentColor}.skip-link:focus{left:.75rem;top:.75rem}main:focus{outline:none}`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        {/* Reserve the masthead geometry at first paint so a slow external
            stylesheet cannot let the banner balloon to its intrinsic height and
            collapse. See critical-css.ts. */}
        <style dangerouslySetInnerHTML={{ __html: CRITICAL_CSS }} />
        <style dangerouslySetInnerHTML={{ __html: SKIP_LINK_CSS }} />
      </head>
      <body>
        {/* Static shell: the header reads no cookies, so every page under this
            layout stays prerenderable. Cart state arrives from
            /api/cart-status after hydration. */}
        <a className="skip-link" href="#main">Skip to content</a>
        <SiteHeaderClient />
        <main id="main" tabIndex={-1}>{children}</main>
        <SiteFooter />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(buildSiteJsonLd()) }} />
      </body>
    </html>
  );
}

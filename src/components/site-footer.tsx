import Link from "next/link";
import { BrandIcon } from "./brand-icon";
import { policyFooterLinks } from "@/lib/commerce/policies";
import { ETSY_SHOP_URL, SHOW_ETSY_LINKS } from "@/lib/site";

export function SiteFooter() {
  const policies = policyFooterLinks();
  return (
    <footer className="site-footer">
      <div className="shell site-footer__inner">
        <p>All images and content ©2026 Marisa Rivera Art. All rights reserved.</p>
        {policies.length > 0 && (
          <nav className="site-footer__policies" aria-label="Store policies">
            {policies.map((policy) => <Link key={policy.kind} href={policy.url}>{policy.label}</Link>)}
          </nav>
        )}
        <div className="site-footer__social">
          <Link href="https://www.instagram.com/marisariveraart/" target="_blank" rel="noreferrer" aria-label="Marisa Rivera Art on Instagram"><BrandIcon name="instagram" size={17} /></Link>
          {SHOW_ETSY_LINKS && <Link href={ETSY_SHOP_URL} target="_blank" rel="noreferrer" aria-label="Marisa Rivera Art shop on Etsy"><BrandIcon name="etsy" size={17} /></Link>}
        </div>
      </div>
    </footer>
  );
}

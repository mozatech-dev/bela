import { ArrowRight } from "lucide-react";
import { DEMO_URL, NAV_LINKS } from "@/lib/landing/content";

export default function SiteHeader() {
  return (
    <header className="lp-header">
      <div className="lp-container lp-header-inner">
        <a className="lp-brand" href="#atas" aria-label="BELA — kembali ke atas">
          <img
            className="lp-brand-logo"
            src="/landing/brand/bela-logo-primary.svg"
            alt="BELA"
            width={106}
            height={26}
            decoding="async"
          />
        </a>

        <nav className="lp-nav" aria-label="Navigasi utama">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>

        <a className="lp-btn lp-btn-primary lp-btn-sm lp-header-cta" href={DEMO_URL}>
          Buka demo live
          <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
        </a>
      </div>
    </header>
  );
}

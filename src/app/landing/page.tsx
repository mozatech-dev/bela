import SiteHeader from "@/components/landing/SiteHeader";
import Hero from "@/components/landing/Hero";
import ProblemSection from "@/components/landing/ProblemSection";
import ProductStatement from "@/components/landing/ProductStatement";
import StepsSection from "@/components/landing/StepsSection";
import StopBand from "@/components/landing/StopBand";
import GatesSection from "@/components/landing/GatesSection";
import DocumentsSection from "@/components/landing/DocumentsSection";
import ProductTour from "@/components/landing/ProductTour";
import PrivacySection from "@/components/landing/PrivacySection";
import FaqSection from "@/components/landing/FaqSection";
import FinalCta from "@/components/landing/FinalCta";
import SiteFooter from "@/components/landing/SiteFooter";
import { JSON_LD_FAQ, SITE_URL } from "@/lib/landing/content";

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/landing#webpage`,
      url: `${SITE_URL}/landing`,
      name: "BELA — Bukti jadi berkas.",
      description:
        "Unggah bukti penipuan belanja online. Agen BELA merakit tiga dokumen siap kirim, lalu berhenti. Anda periksa, Anda setujui, Anda kirim.",
      inLanguage: "id-ID",
      isPartOf: {
        "@type": "WebSite",
        name: "BELA",
        url: SITE_URL,
      },
    },
    {
      "@type": "SoftwareApplication",
      "@id": `${SITE_URL}/landing#app`,
      name: "BELA",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      url: SITE_URL,
      inLanguage: "id-ID",
      description:
        "Ruang insiden penipuan belanja online dengan agen enam langkah yang merakit Form IASC, surat pengaduan bank, dan aduan CekRekening sebagai draft untuk diperiksa sebelum lapor.",
      featureList: [
        "Ruang insiden anonim tanpa login",
        "Agen enam langkah dengan pertanyaan balik saat bukti kurang",
        "Dua gerbang manusia: validasi fakta dan persetujuan kirim",
        "Tiga dokumen laporan: Form IASC, surat pengaduan bank, aduan CekRekening",
        "KTP diblur dan penghapusan otomatis 24 jam",
      ],
      creator: {
        "@type": "Organization",
        name: "Tim BELA · Tech League 2026",
      },
    },
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/landing#faq`,
      mainEntity: JSON_LD_FAQ,
    },
  ],
};

export default function LandingPage() {
  const json = JSON.stringify(jsonLd).replace(/</g, "\\u003c");

  return (
    <div id="atas">
      <a className="lp-skip" href="#konten-utama">
        Lewati ke konten utama
      </a>
      <SiteHeader />
      <main id="konten-utama" tabIndex={-1}>
        <Hero />
        <ProblemSection />
        <ProductStatement />
        <StepsSection />
        <StopBand />
        <GatesSection />
        <DocumentsSection />
        <ProductTour />
        <PrivacySection />
        <FaqSection />
        <FinalCta />
      </main>
      <SiteFooter />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
    </div>
  );
}

import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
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
import { JSON_LD_FAQ, OG_IMAGE_URL, SITE_URL } from "@/lib/landing/content";
import "./landing.css";

const jakarta = localFont({
  src: [
    {
      path: "./fonts/PlusJakartaSans-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/PlusJakartaSans-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "./fonts/PlusJakartaSans-SemiBold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "./fonts/PlusJakartaSans-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-landing",
  display: "swap",
  preload: true,
  fallback: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "Arial", "sans-serif"],
});

const title = "BELA — Bukti jadi berkas. Agen tanggap darurat penipuan belanja online";
const description =
  "Unggah bukti penipuan belanja online. Agen BELA merakit tiga dokumen siap kirim, lalu berhenti. Anda periksa, Anda setujui, Anda kirim.";
const ogTitle = "BELA — Bukti jadi berkas.";
const ogDescription =
  "Enam langkah agen. Dua gerbang manusia. Tidak ada dokumen keluar sebelum Anda menekan Setujui.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  applicationName: "BELA",
  authors: [{ name: "Tim BELA · Tech League 2026" }],
  keywords: [
    "BELA",
    "penipuan belanja online",
    "laporan penipuan",
    "Form IASC",
    "CekRekening",
    "pengaduan bank",
    "ruang insiden",
  ],
  alternates: {
    canonical: "/",
  },
  icons: {
    icon: [
      { url: "/landing/brand/bela-favicon.svg", type: "image/svg+xml" },
      { url: "/landing/brand/bela-favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: "/landing/brand/bela-favicon-512.png",
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: "/",
    siteName: "BELA",
    title: ogTitle,
    description: ogDescription,
    images: [
      {
        url: OG_IMAGE_URL,
        width: 1200,
        height: 630,
        alt: 'Kartu BELA bertuliskan "Bukti jadi berkas." dengan tangkapan layar asli layar review BELA dan data demo sintetis.',
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: ogTitle,
    description: ogDescription,
    images: [OG_IMAGE_URL],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F7F6F3",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}/#webpage`,
      url: `${SITE_URL}/`,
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
      "@id": `${SITE_URL}/ruang-insiden#app`,
      name: "BELA",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      url: `${SITE_URL}/ruang-insiden`,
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
      "@id": `${SITE_URL}/#faq`,
      mainEntity: JSON_LD_FAQ,
    },
  ],
};

export default function LandingPage() {
  const json = JSON.stringify(jsonLd).replace(/</g, "\\u003c");

  return (
    <div className={`lp ${jakarta.variable}`}>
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
    </div>
  );
}

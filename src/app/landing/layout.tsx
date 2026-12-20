import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { OG_IMAGE_URL, SITE_URL } from "@/lib/landing/content";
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
    canonical: "/landing",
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
    url: "/landing",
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

export default function LandingLayout({ children }: { children: ReactNode }) {
  return <div className={`lp ${jakarta.variable}`}>{children}</div>;
}

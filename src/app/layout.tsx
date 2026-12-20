import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { OG_IMAGE_URL, SITE_URL } from "@/lib/landing/content";
import "./globals.css";

const title = "BELA — Ruang insiden penipuan belanja online";
const description =
  "Unggah bukti penipuan belanja online, periksa fakta, dan siapkan tiga dokumen laporan. Semua dokumen adalah draft untuk diperiksa sebelum lapor.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  applicationName: "BELA",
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
    siteName: "BELA",
    title,
    description,
    images: [
      {
        url: OG_IMAGE_URL,
        width: 1200,
        height: 630,
        alt: "Kartu BELA bertuliskan \"Bukti jadi berkas.\" dengan tangkapan layar asli layar review BELA.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [OG_IMAGE_URL],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0B5563",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}

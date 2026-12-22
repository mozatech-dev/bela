import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import { SITE_URL } from "@/lib/landing/content";
import "./room.css";

const jakarta = localFont({
  src: [
    {
      path: "../fonts/PlusJakartaSans-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../fonts/PlusJakartaSans-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../fonts/PlusJakartaSans-SemiBold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../fonts/PlusJakartaSans-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-room",
  display: "swap",
  preload: true,
  fallback: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "Arial", "sans-serif"],
});

const title = "Ruang Insiden, BELA";
const description =
  "Ruang insiden anonim BELA: beri consent, unggah bukti penipuan belanja online, periksa fakta di Gerbang 1, lalu setujui dan kirim laporan di Gerbang 2. Tanpa login, data demo sintetis, sesi terhapus otomatis dalam 24 jam.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  applicationName: "BELA",
  alternates: {
    canonical: "/ruang-insiden",
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: "/ruang-insiden",
    siteName: "BELA",
    title,
    description,
  },
  twitter: {
    card: "summary",
    title,
    description,
  },
  robots: {
    index: false,
    follow: true,
  },
};

export default function RuangInsidenLayout({ children }: { children: ReactNode }) {
  return <div className={`room ${jakarta.variable}`}>{children}</div>;
}

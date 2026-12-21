import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SITE_URL } from "@/lib/landing/content";

const title = "Ruang Insiden — BELA";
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
  return <>{children}</>;
}

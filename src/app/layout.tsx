import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "BELA — Ruang insiden penipuan belanja online",
  description:
    "Unggah bukti penipuan belanja online, periksa fakta, dan siapkan tiga dokumen laporan. Semua dokumen adalah draft untuk diperiksa sebelum lapor.",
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

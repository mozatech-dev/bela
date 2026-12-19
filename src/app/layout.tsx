import type { Metadata } from "next";
import type { ReactNode } from "react";

// BELA Sprint 0 — layout minimal, tanpa font/gambar/CDN eksternal.

export const metadata: Metadata = {
  title: "BELA — Sprint 0 · fondasi",
  description:
    "Scaffold BELA Sprint 0: agen tanggap darurat penipuan belanja online. Draft untuk diperiksa korban.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}

import type { NextConfig } from "next";

// BELA — header keamanan global (SEC-02/SEC-08) dan konfigurasi minimal.
// Font/gambar lokal (tidak ada CDN eksternal); CSP mengizinkan inline script
// Next.js dan JSON-LD landing, tanpa mengizinkan framing pihak ketiga.
const isProd = process.env.NODE_ENV === "production";

const securityHeaders: Array<{ key: string; value: string }> = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=(), gyroscope=()",
  },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
      "object-src 'none'",
      "script-src 'self' 'unsafe-inline'" + (isProd ? "" : " 'unsafe-eval'"),
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob:",
      "font-src 'self' data:",
      "connect-src 'self'",
      "frame-src 'none'",
      "worker-src 'self' blob:",
      "manifest-src 'self'",
    ].join("; "),
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isProd
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=31536000; includeSubDomains",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async redirects() {
    return [
      // Landing pindah ke root; /landing dipertahankan sebagai alias permanen
      // exact-path saja agar aset publik /landing/brand/... tetap 200.
      { source: "/landing", destination: "/", permanent: true },
      { source: "/demo", destination: "/ruang-insiden", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
      {
        source: "/api/incidents",
        headers: [
          { key: "Cache-Control", value: "no-store, private" },
          { key: "Pragma", value: "no-cache" },
          { key: "Vary", value: "Cookie" },
        ],
      },
      {
        source: "/api/incidents/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store, private" },
          { key: "Pragma", value: "no-cache" },
          { key: "Vary", value: "Cookie" },
        ],
      },
    ];
  },
};

export default nextConfig;

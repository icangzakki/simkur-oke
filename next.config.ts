import type { NextConfig } from "next";

const adalahDev = process.env.NODE_ENV !== "production";

/**
 * Content-Security-Policy tanpa nonce (agar halaman tetap ringan & dapat di-cache).
 * - 'unsafe-inline' pada script dibutuhkan Next.js App Router untuk skrip bootstrap inline.
 * - 'unsafe-eval' hanya aktif saat pengembangan (HMR).
 * - img-src 'data:' untuk logo/kop base64 pada pratinjau laporan (<iframe srcDoc>).
 * - Tidak ada sumber eksternal: seluruh font, skrip, dan gambar berasal dari domain sendiri.
 */
const CSP = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${adalahDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2", "playwright-core", "exceljs"],
  outputFileTracingIncludes: {
    "/api/laporan/**": [
      "./node_modules/generator-function/**/*",
      "./node_modules/async-function/**/*",
    ],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Content-Security-Policy", value: CSP },
        ],
      },
    ];
  },
};

export default config;

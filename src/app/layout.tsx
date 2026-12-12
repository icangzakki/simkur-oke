import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "SIMKUR SMK", template: "%s · SIMKUR SMK" },
  description: "Sistem informasi Waka Kurikulum: perangkat ajar, supervisi, dan jurnal mengajar.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#5648a2" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}

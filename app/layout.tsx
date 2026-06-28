import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "DataMine Studio Pro v1 | No-Code Data Analytics Platform",
  description:
    "Platform analitik data no-code berbasis Vercel dan Supabase untuk project workspace, upload dataset, profiling, evaluasi model, prediksi, laporan, admin, audit log, dan RLS security.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#070817",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}

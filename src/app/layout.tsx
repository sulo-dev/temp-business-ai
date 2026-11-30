// src/app/layout.tsx
import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { BusinessStoreProvider } from "@/store/BusinessStoreProvider";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "SULO Business OS — Multi-Role POS, Inventory & Finance",
    template: "%s | SULO Business OS",
  },
  description:
    "Sistem manajemen bisnis, kasir POS, inventori HPP WAC, keuangan terpusat, dan asisten AI dengan isolasi hak akses berbasis peran (RBAC).",
};

export const viewport: Viewport = {
  themeColor: "#011D58",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakartaSans.variable} ${jetBrainsMono.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen bg-slate-50 font-sans text-sulo-navy antialiased selection:bg-sulo-flame/20 selection:text-sulo-navy">
        <BusinessStoreProvider>{children}</BusinessStoreProvider>
      </body>
    </html>
  );
}
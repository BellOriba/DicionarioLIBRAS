import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { GlobalCanvasProvider } from "../components/avatar/GlobalCanvasProvider";
import { SiteFooter } from "../components/layout/SiteFooter";
import { SiteHeader } from "../components/layout/SiteHeader";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-plus-jakarta-sans",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Sinalário Livre — Dicionário de Libras",
  description:
    "Dicionário de Língua Brasileira de Sinais (Libras) em 3D com busca em português, Atlas das 79 Configurações de Mão, Datilologia e transcrição fonológica.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="pt-BR"
      className={`${plusJakartaSans.variable} ${inter.variable} ${jetbrainsMono.variable}`}
    >
      <body className="flex min-h-screen flex-col bg-[var(--bg-page)] font-sans text-[var(--text-primary)] antialiased">
        <GlobalCanvasProvider>
          <SiteHeader />
          <div className="flex-1">{children}</div>
          <SiteFooter />
        </GlobalCanvasProvider>
      </body>
    </html>
  );
}

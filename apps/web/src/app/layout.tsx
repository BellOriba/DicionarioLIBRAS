import type { Metadata } from "next";
import type { ReactNode } from "react";
import { GlobalCanvasProvider } from "../components/avatar/GlobalCanvasProvider";
import "./globals.css";

export const metadata: Metadata = {
  title: "DicionarioLIBRAS — 3D Phonological LIBRAS Platform",
  description:
    "Open-source 3D Brazilian Sign Language (LIBRAS) dictionary, handshape atlas, fingerspelling trainer, and Anki deck generator.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <GlobalCanvasProvider>{children}</GlobalCanvasProvider>
      </body>
    </html>
  );
}

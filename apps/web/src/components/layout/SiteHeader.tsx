"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/dicionario", label: "Dicionário" },
  { href: "/atlas-cm", label: "Atlas CMs" },
  { href: "/datilologia", label: "Datilologia" },
  { href: "/player", label: "Visualizador 3D (Temporário/DEV)" },
] as const;

export function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[var(--brand-primary)] transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
        >
          <img
            src="/logo-sinalario.svg"
            alt=""
            aria-hidden="true"
            width={32}
            height={35}
            className="h-9 w-auto shrink-0"
          />
          <span className="font-display text-xl font-bold tracking-tight text-[var(--brand-primary)]">
            Sinalário Livre
          </span>
        </Link>

        <nav aria-label="Navegação principal" className="flex items-center gap-1 sm:gap-2">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`rounded px-2.5 py-1.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)] ${
                  isActive
                    ? "bg-[var(--bg-subtle)] text-[var(--brand-primary)]"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

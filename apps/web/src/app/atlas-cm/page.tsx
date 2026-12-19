"use client";

import type { HandPoseMap } from "@libras/avatar-engine";
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { HandshapeStudioViewport } from "../../components/avatar/HandshapeStudioViewport";

interface HandshapeItem {
  id: number;
  code: string;
  family: string;
  label_pt: string;
  ref_brito_46: string | null;
  ref_pimenta_61: string | null;
  ref_felipe_64: string | null;
  ref_faria_79: string | null;
  ref_signbank_ufsc: string | null;
  hamnosys_symbol: string;
  pose_json: HandPoseMap;
}

const FAMILY_LABELS: Record<string, string> = {
  all: "Todas",
  punho_fechado: "Punho Fechado",
  mao_aberta: "Mão Aberta",
  um_dedo: "Um Dedo",
  dois_dedos: "Dois Dedos",
  tres_dedos: "Três Dedos",
  quatro_dedos: "Quatro Dedos",
  curvada_garra: "Curvada / Garra",
  pinca_anel: "Pinça / Anel",
};

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

function HandshapeMetadataCard({
  item,
  badge,
}: {
  item: HandshapeItem;
  badge: string;
}) {
  return (
    <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] font-medium uppercase tracking-wide text-[var(--brand-primary)]">
            {badge}
          </span>
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            {item.label_pt}
          </h2>
          <p className="font-mono text-xs text-[var(--text-muted)]">{item.code}</p>
        </div>
        <span className="rounded-sm border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--text-secondary)]">
          {FAMILY_LABELS[item.family] ?? item.family}
        </span>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-[var(--border-default)] pt-3 text-xs sm:grid-cols-3">
        <div>
          <dt className="text-[var(--text-muted)]">Faria-Nascimento (79)</dt>
          <dd className="font-mono font-medium text-[var(--text-primary)]">
            {item.ref_faria_79 ?? "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--text-muted)]">Ferreira-Brito (46)</dt>
          <dd className="font-mono font-medium text-[var(--text-primary)]">
            {item.ref_brito_46 ?? "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--text-muted)]">Pimenta (61)</dt>
          <dd className="font-mono font-medium text-[var(--text-primary)]">
            {item.ref_pimenta_61 ?? "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--text-muted)]">Tanya Felipe (64)</dt>
          <dd className="font-mono font-medium text-[var(--text-primary)]">
            {item.ref_felipe_64 ?? "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--text-muted)]">SignBank UFSC</dt>
          <dd className="font-mono font-medium text-[var(--text-primary)]">
            {item.ref_signbank_ufsc ?? "—"}
          </dd>
        </div>
        <div>
          <dt className="text-[var(--text-muted)]">HamNoSys</dt>
          <dd
            className="truncate font-mono text-[var(--text-primary)]"
            title={item.hamnosys_symbol}
          >
            {item.hamnosys_symbol}
          </dd>
        </div>
      </dl>
    </div>
  );
}

export default function AtlasCMPage() {
  const [items, setItems] = useState<HandshapeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [family, setFamily] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [mirrored, setMirrored] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [activeSlot, setActiveSlot] = useState<"A" | "B">("A");

  const [selectedA, setSelectedA] = useState<HandshapeItem | null>(null);
  const [selectedB, setSelectedB] = useState<HandshapeItem | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchHandshapes() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(`${API_BASE_URL}/api/v1/handshapes?limit=100`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as { items: HandshapeItem[]; total: number };
        if (!cancelled) {
          setItems(data.items);
          setSelectedA(data.items[0] ?? null);
          setSelectedB(data.items[10] ?? data.items[1] ?? null);
        }
      } catch {
        if (!cancelled) {
          setError(
            "Não foi possível carregar o catálogo de Configurações de Mão no momento. Tente novamente em instantes.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchHandshapes();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (family !== "all" && item.family !== family) {
        return false;
      }
      if (!q) {
        return true;
      }
      return (
        item.code.toLowerCase().includes(q) ||
        item.label_pt.toLowerCase().includes(q) ||
        item.hamnosys_symbol.toLowerCase().includes(q) ||
        (item.ref_signbank_ufsc?.toLowerCase().includes(q) ?? false) ||
        (item.ref_faria_79?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [items, family, query]);

  const handleSelectCard = (item: HandshapeItem) => {
    if (compareMode && activeSlot === "B") {
      setSelectedB(item);
    } else {
      setSelectedA(item);
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-default)] pb-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Atlas das 79 Configurações de Mão (CM)
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Inventário canônico (Faria-Nascimento 79) com mapeamento cruzado (Brito 46, Pimenta 61,
            Felipe 64, SignBank UFSC) e inspeção 3D interativa.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex cursor-pointer items-center gap-2 rounded border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={mirrored}
              onChange={(e) => setMirrored(e.target.checked)}
              className="accent-[var(--brand-primary)]"
            />
            <span>Modo Canhoto</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded border border-[var(--border-default)] bg-[var(--bg-surface)] px-3 py-2 text-[var(--text-primary)]">
            <input
              type="checkbox"
              checked={compareMode}
              onChange={(e) => setCompareMode(e.target.checked)}
              className="accent-[var(--brand-primary)]"
            />
            <span>Comparar (A vs B)</span>
          </label>
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-[var(--status-error)]/30 bg-[var(--status-error)]/5 p-4 text-sm text-[var(--status-error)]"
        >
          <p className="font-semibold">Catálogo indisponível</p>
          <p className="mt-1 text-xs">{error}</p>
        </div>
      ) : null}

      {/* 3D Inspection Stage */}
      {selectedA ? (
        <section
          className={`grid grid-cols-1 gap-4 ${compareMode && selectedB ? "lg:grid-cols-2" : "lg:grid-cols-12"}`}
        >
          <div className={`flex flex-col gap-3 ${compareMode ? "" : "lg:col-span-7"}`}>
            <HandshapeStudioViewport
              pose={selectedA.pose_json}
              mirrored={mirrored}
              label={`CM A · ${selectedA.code}${mirrored ? " · Canhoto" : ""}`}
              className="h-80 w-full sm:h-96"
            />
            <HandshapeMetadataCard item={selectedA} badge="Configuração A" />
          </div>

          {compareMode && selectedB ? (
            <div className="flex flex-col gap-3">
              <HandshapeStudioViewport
                pose={selectedB.pose_json}
                mirrored={mirrored}
                label={`CM B · ${selectedB.code}${mirrored ? " · Canhoto" : ""}`}
                className="h-80 w-full sm:h-96"
              />
              <HandshapeMetadataCard item={selectedB} badge="Configuração B" />
            </div>
          ) : (
            <div className="flex flex-col justify-between gap-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
              <div>
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Como usar o Atlas 3D
                </h2>
                <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  <li>
                    • <strong className="text-[var(--text-primary)]">Gire a mão em 360°</strong>{" "}
                    arrastando no viewport e use o scroll para zoom nos dedos.
                  </li>
                  <li>
                    • Ative{" "}
                    <strong className="text-[var(--text-primary)]">Comparar (A vs B)</strong> para
                    inspecionar pares mínimos de Configurações de Mão lado a lado em 3D.
                  </li>
                  <li>
                    • Use o <strong className="text-[var(--text-primary)]">Modo Canhoto</strong>{" "}
                    para espelhar instantaneamente a mão dominante.
                  </li>
                </ul>
              </div>
              <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)]">
                <p className="font-medium text-[var(--text-primary)]">
                  Total carregado do catálogo: <span className="font-mono">{items.length}</span> CMs
                </p>
                <p className="mt-1">
                  Exibindo <span className="font-mono">{filteredItems.length}</span> resultados com
                  os filtros atuais.
                </p>
              </div>
            </div>
          )}
        </section>
      ) : loading ? (
        <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-secondary)]">
          Carregando inventário das 79 Configurações de Mão...
        </div>
      ) : null}

      {/* Filter & Search Bar */}
      <section className="flex flex-col gap-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-11 min-w-64 flex-1 items-center rounded border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 transition focus-within:border-[var(--brand-primary)] focus-within:bg-[var(--bg-surface)] focus-within:ring-2 focus-within:ring-[var(--brand-primary)]/15">
            <Search
              className="mr-2.5 h-4 w-4 shrink-0 text-[var(--text-muted)]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar por código, nome, HamNoSys ou referência (ex: CM_26, L, hamflathand)..."
              aria-label="Filtrar configurações de mão"
              className="h-full w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
          </div>

          {compareMode ? (
            <div className="flex items-center gap-1.5 text-xs">
              <span className="text-[var(--text-muted)]">Ao clicar, preencher:</span>
              <button
                type="button"
                onClick={() => setActiveSlot("A")}
                className={`rounded border px-2.5 py-1 font-medium transition ${
                  activeSlot === "A"
                    ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                    : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                }`}
              >
                CM A
              </button>
              <button
                type="button"
                onClick={() => setActiveSlot("B")}
                className={`rounded border px-2.5 py-1 font-medium transition ${
                  activeSlot === "B"
                    ? "border-[var(--accent-warm)] bg-[var(--accent-warm)] text-white"
                    : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                }`}
              >
                CM B
              </button>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {Object.entries(FAMILY_LABELS).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFamily(key)}
              aria-pressed={family === key}
              className={`rounded-sm border px-2.5 py-1 text-xs font-medium transition ${
                family === key
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* 79-CM Catalog Grid */}
      <section className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {filteredItems.map((item) => {
          const isA = selectedA?.code === item.code;
          const isB = compareMode && selectedB?.code === item.code;
          return (
            <button
              key={item.code}
              type="button"
              onClick={() => handleSelectCard(item)}
              className={`flex flex-col gap-1 rounded-md border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)] ${
                isA
                  ? "border-[var(--brand-primary)] border-l-4 bg-[var(--bg-surface)]"
                  : isB
                    ? "border-[var(--accent-warm)] border-l-4 bg-[var(--bg-surface)]"
                    : "border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                  {item.code}
                </span>
                {isA ? (
                  <span className="rounded-sm bg-[var(--brand-primary)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                    A
                  </span>
                ) : isB ? (
                  <span className="rounded-sm bg-[var(--accent-warm)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                    B
                  </span>
                ) : (
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    #{item.ref_faria_79}
                  </span>
                )}
              </div>
              <p className="line-clamp-2 text-xs text-[var(--text-secondary)]">{item.label_pt}</p>
              <span className="mt-auto truncate font-mono text-[11px] text-[var(--text-muted)]">
                {item.hamnosys_symbol}
              </span>
            </button>
          );
        })}
      </section>
    </main>
  );
}

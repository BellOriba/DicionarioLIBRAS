"use client";

import type { HandPoseMap } from "@libras/avatar-engine";
import Link from "next/link";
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
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-xs font-medium text-blue-700">{badge}</span>
          <h2 className="text-base font-semibold text-slate-900">{item.label_pt}</h2>
          <p className="font-mono text-xs text-slate-500">{item.code}</p>
        </div>
        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-700">
          {FAMILY_LABELS[item.family] ?? item.family}
        </span>
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-3">
        <div>
          <dt className="text-slate-500">Faria-Nascimento (79)</dt>
          <dd className="font-mono font-medium text-slate-900">{item.ref_faria_79 ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Ferreira-Brito (46)</dt>
          <dd className="font-mono font-medium text-slate-900">{item.ref_brito_46 ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Pimenta (61)</dt>
          <dd className="font-mono font-medium text-slate-900">{item.ref_pimenta_61 ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Tanya Felipe (64)</dt>
          <dd className="font-mono font-medium text-slate-900">{item.ref_felipe_64 ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">SignBank UFSC</dt>
          <dd className="font-mono font-medium text-slate-900">{item.ref_signbank_ufsc ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-slate-500">HamNoSys</dt>
          <dd className="truncate font-mono text-slate-800" title={item.hamnosys_symbol}>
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
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? `Não foi possível conectar à API (${API_BASE_URL}): ${err.message}`
              : "Erro ao carregar Configurações de Mão.",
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
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 text-xs">
            <Link href="/" className="font-medium text-blue-700 underline-offset-4 hover:underline">
              ← Início
            </Link>
            <span className="text-slate-400">/</span>
            <Link
              href="/player"
              className="font-medium text-slate-600 underline-offset-4 hover:underline"
            >
              Player 3D
            </Link>
            <span className="text-slate-400">/</span>
            <span className="font-medium text-slate-500">Sprint 2 — Atlas 3D</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Atlas das 79 Configurações de Mão (CM)
          </h1>
          <p className="text-sm text-slate-600">
            Inventário canônico (Faria-Nascimento 79) com mapeamento cruzado (Brito 46, Pimenta 61,
            Felipe 64, SignBank UFSC) e visualização 3D giratória alimentada pelo PostgreSQL.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700">
            <input
              type="checkbox"
              checked={mirrored}
              onChange={(e) => setMirrored(e.target.checked)}
              className="accent-blue-700"
            />
            <span>Modo Canhoto</span>
          </label>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-700">
            <input
              type="checkbox"
              checked={compareMode}
              onChange={(e) => setCompareMode(e.target.checked)}
              className="accent-blue-700"
            />
            <span>Comparar Lado a Lado (A vs B)</span>
          </label>
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <p className="font-semibold">API indisponível</p>
          <p className="mt-1 text-xs text-red-800">{error}</p>
          <p className="mt-2 font-mono text-xs text-red-700">
            Inicie o backend com: <code>make dev-api</code> (e garanta o seed com{" "}
            <code>make db-seed-handshapes</code>).
          </p>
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
            <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Como usar o Atlas 3D</h2>
                <ul className="mt-2 space-y-2 text-xs leading-relaxed text-slate-600">
                  <li>
                    • <strong>Gire a mão em 360°</strong> arrastando no viewport e use o scroll para
                    zoom nos dedos.
                  </li>
                  <li>
                    • Ative <strong>Comparar Lado a Lado</strong> para inspecionar pares mínimos de
                    CM simultaneamente no mesmo contexto WebGL.
                  </li>
                  <li>
                    • Use o <strong>Modo Canhoto</strong> para espelhar instantaneamente a mão
                    dominante.
                  </li>
                </ul>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                <p className="font-medium text-slate-800">
                  Total carregado do PostgreSQL: <span className="font-mono">{items.length}</span>{" "}
                  CMs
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
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Carregando inventário das 79 Configurações de Mão...
        </div>
      ) : null}

      {/* Filter & Search Bar */}
      <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por código, nome, HamNoSys ou referência (ex: CM_26, L, hamflathand)..."
            className="min-w-64 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:outline-none"
          />

          {compareMode ? (
            <div className="flex items-center gap-1 text-xs">
              <span className="text-slate-500">Ao clicar, preencher:</span>
              <button
                type="button"
                onClick={() => setActiveSlot("A")}
                className={`rounded-md border px-2.5 py-1 font-medium ${
                  activeSlot === "A"
                    ? "border-blue-700 bg-blue-50 text-blue-900"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                CM A
              </button>
              <button
                type="button"
                onClick={() => setActiveSlot("B")}
                className={`rounded-md border px-2.5 py-1 font-medium ${
                  activeSlot === "B"
                    ? "border-blue-700 bg-blue-50 text-blue-900"
                    : "border-slate-200 bg-white text-slate-700"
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
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                family === key
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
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
              className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                isA || isB
                  ? "border-blue-700 bg-blue-50/70"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-semibold text-slate-900">{item.code}</span>
                {isA ? (
                  <span className="rounded bg-blue-700 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    A
                  </span>
                ) : isB ? (
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    B
                  </span>
                ) : (
                  <span className="font-mono text-[11px] text-slate-400">#{item.ref_faria_79}</span>
                )}
              </div>
              <p className="line-clamp-2 text-xs text-slate-700">{item.label_pt}</p>
              <span className="mt-auto truncate font-mono text-[11px] text-slate-400">
                {item.hamnosys_symbol}
              </span>
            </button>
          );
        })}
      </section>
    </main>
  );
}

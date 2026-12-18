"use client";

import {
  type CameraPresetKey,
  type HandPoseMap,
  createPhonologyPreviewSampler,
} from "@libras/avatar-engine";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AvatarViewport } from "../../components/avatar/AvatarViewport";

interface SignSummary {
  id: number;
  variant_code: string;
  gloss: string;
  primary_lemma: string | null;
  lemmas: string[];
  grammatical_cat: string;
  semantic_domain: string | null;
  definition_pt: string;
  iconicity_note: string | null;
  cultural_note: string | null;
  regions: string[];
  dominant_cm_code: string;
  handedness: string;
  location_primary: string;
  movement_type: string;
  palm_orientation: string;
  nmf_tags: string[];
  hamnosys_str: string;
  review_status: string;
}

interface MinimalPair {
  variant_code: string;
  gloss: string;
  primary_lemma: string | null;
  differing_parameter: string;
  source_value: string;
  target_value: string;
}

interface SignDetail extends SignSummary {
  usage_examples: Array<{ pt?: string; gloss?: string }>;
  phonology_json: Record<string, unknown>;
  sigml_xml: string;
  minimal_pairs: MinimalPair[];
}

interface SearchResponse {
  query: string | null;
  resolved_irregular_lemmas: string[];
  items: SignSummary[];
  total: number;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const QUICK_QUERIES = ["banco", "fui", "sabado", "auxiliar", "obrigado"] as const;

const PARAM_LABELS: Record<string, string> = {
  dominant_cm_start: "Configuração de Mão (CM)",
  location_primary: "Ponto de Articulação (PA)",
  movement_type: "Movimento (M)",
  palm_orientation: "Orientação da Palma (Or)",
  handedness: "Número de Mãos",
  nmf_tags: "Expressão Não-Manual (ENM)",
};

export default function DicionarioPage() {
  const [query, setQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [movementFilter, setMovementFilter] = useState("");
  const [handednessFilter, setHandednessFilter] = useState("");

  const [results, setResults] = useState<SignSummary[]>([]);
  const [resolvedIrregulars, setResolvedIrregulars] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [detail, setDetail] = useState<SignDetail | null>(null);
  const [activeHandPose, setActiveHandPose] = useState<HandPoseMap | undefined>(undefined);
  const [notationTab, setNotationTab] = useState<"sigml" | "hamnosys" | "json">("sigml");

  // 3D Preview Player controls (zero-rerender timeRef clock)
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<0.5 | 1 | 1.5>(1);
  const [cameraPreset, setCameraPreset] = useState<CameraPresetKey>("front");
  const [mirrored, setMirrored] = useState(false);
  const [showTrail, setShowTrail] = useState(true);
  const timeRef = useRef(0);

  const previewSampler = useMemo(() => {
    if (!detail) {
      return undefined;
    }
    return createPhonologyPreviewSampler({
      gloss: detail.gloss,
      locationPrimary: detail.location_primary,
      movementType: detail.movement_type,
      handedness: detail.handedness,
      nmfTags: detail.nmf_tags,
      durationSec: 1.6,
    });
  }, [detail]);

  useEffect(() => {
    if (detail) {
      timeRef.current = 0;
    }
  }, [detail]);

  useEffect(() => {
    if (!isPlaying || !detail) {
      return;
    }
    let rafId = 0;
    let lastTs = performance.now();
    const duration = 1.6;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const next = timeRef.current + dt * speed;
      timeRef.current = next >= duration ? next % duration : next;
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed, detail]);

  useEffect(() => {
    let cancelled = false;

    async function runSearch() {
      try {
        setLoading(true);
        setError(null);
        const params = new URLSearchParams();
        if (query.trim()) params.set("q", query.trim());
        if (locationFilter) params.set("location", locationFilter);
        if (movementFilter) params.set("movement", movementFilter);
        if (handednessFilter) params.set("handedness", handednessFilter);

        const res = await fetch(`${API_BASE_URL}/api/v1/search?${params.toString()}`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as SearchResponse;
        if (!cancelled) {
          setResults(data.items);
          setResolvedIrregulars(data.resolved_irregular_lemmas);
          setTotal(data.total);
          if (data.items.length > 0 && !data.items.some((i) => i.variant_code === selectedCode)) {
            setSelectedCode(data.items[0]?.variant_code ?? null);
          } else if (data.items.length === 0) {
            setSelectedCode(null);
            setDetail(null);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? `Não foi possível consultar a API (${API_BASE_URL}): ${err.message}`
              : "Erro ao consultar o dicionário.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    const timer = setTimeout(runSearch, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, locationFilter, movementFilter, handednessFilter, selectedCode]);

  useEffect(() => {
    if (!selectedCode) {
      return;
    }
    let cancelled = false;
    async function loadDetail() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/signs/${selectedCode}`);
        if (!res.ok) {
          return;
        }
        const data = (await res.json()) as SignDetail;
        if (!cancelled) {
          setDetail(data);
        }
        const hsRes = await fetch(`${API_BASE_URL}/api/v1/handshapes/${data.dominant_cm_code}`);
        if (hsRes.ok && !cancelled) {
          const hsData = (await hsRes.json()) as { pose_json: HandPoseMap };
          setActiveHandPose(hsData.pose_json);
        }
      } catch {
        // Handled by main search error banner
      }
    }
    loadDetail();
    return () => {
      cancelled = true;
    };
  }, [selectedCode]);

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
              href="/atlas-cm"
              className="font-medium text-slate-600 underline-offset-4 hover:underline"
            >
              Atlas 79 CMs
            </Link>
            <span className="text-slate-400">/</span>
            <Link
              href="/datilologia"
              className="font-medium text-slate-600 underline-offset-4 hover:underline"
            >
              Datilologia
            </Link>
            <span className="text-slate-400">/</span>
            <span className="font-medium text-slate-500">Sprint 3 — Dicionário</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Dicionário Fonológico & Semântico de LIBRAS
          </h1>
          <p className="text-sm text-slate-600">
            Busca em português com desambiguação de acepções, verbos irregulares, busca reversa
            fonológica, Pares Mínimos exatos e notação determinística HamNoSys / SiGML.
          </p>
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
            Inicie com: <code>make dev-api</code> e popule sinais de exemplo com{" "}
            <code>make db-seed-signs</code>.
          </p>
        </div>
      ) : null}

      {/* Search & Reverse Phonological Filters */}
      <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar em português (ex: banco, fui, sabado, auxiliar, obrigado)..."
            className="min-w-64 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:bg-white focus:outline-none"
          />

          <select
            aria-label="Ponto de Articulação"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
          >
            <option value="">PA: Todos</option>
            <option value="testa">PA: Testa</option>
            <option value="boca">PA: Boca</option>
            <option value="espaco_neutro">PA: Espaço Neutro</option>
          </select>

          <select
            aria-label="Movimento"
            value={movementFilter}
            onChange={(e) => setMovementFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
          >
            <option value="">Movimento: Todos</option>
            <option value="retilineo">Retilíneo</option>
            <option value="interno">Interno</option>
            <option value="circular">Circular</option>
          </select>

          <select
            aria-label="Mãos"
            value={handednessFilter}
            onChange={(e) => setHandednessFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700"
          >
            <option value="">Mãos: Todas</option>
            <option value="one_hand">1 Mão</option>
            <option value="two_sym">2 Mãos (Simétrico)</option>
            <option value="two_asym">2 Mãos (Assimétrico)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500">Testes rápidos:</span>
          {QUICK_QUERIES.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => {
                setQuery(term);
                setLocationFilter("");
                setMovementFilter("");
                setHandednessFilter("");
              }}
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100"
            >
              {term}
            </button>
          ))}

          {resolvedIrregulars.length > 0 ? (
            <span className="ml-auto rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 font-medium text-blue-900">
              Forma irregular resolvida: <code>{resolvedIrregulars.join(", ")}</code>
            </span>
          ) : (
            <span className="ml-auto font-mono text-slate-500">
              {loading ? "Buscando..." : `${total} resultado(s)`}
            </span>
          )}
        </div>
      </section>

      {/* Results List + Detailed Entry View */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-2.5 lg:col-span-5">
          {results.map((item) => {
            const isSelected = item.variant_code === selectedCode;
            return (
              <button
                key={item.variant_code}
                type="button"
                onClick={() => setSelectedCode(item.variant_code)}
                className={`flex flex-col gap-1.5 rounded-xl border p-4 text-left transition ${
                  isSelected
                    ? "border-blue-700 bg-blue-50/70"
                    : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-semibold text-slate-900">
                    {item.primary_lemma ?? item.gloss}
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700">
                    {item.gloss}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-600">{item.definition_pt}</p>
                <div className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-slate-700">
                    {item.dominant_cm_code}
                  </span>
                  <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-slate-600">
                    PA: {item.location_primary}
                  </span>
                  <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-slate-600">
                    {item.grammatical_cat}
                  </span>
                </div>
              </button>
            );
          })}

          {!loading && results.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
              Nenhum sinal encontrado com esses filtros.
            </div>
          ) : null}
        </div>

        {/* Right Detail Panel */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          {detail ? (
            <>
              {/* Integrated 3D Sign Player */}
              <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
                <AvatarViewport
                  signId="OBRIGADO"
                  customSampler={previewSampler}
                  handPose={activeHandPose}
                  timeRef={timeRef}
                  cameraPreset={cameraPreset}
                  mirrored={mirrored}
                  highlightHands={false}
                  showTrail={showTrail}
                  className="h-72 w-full sm:h-80"
                  label={`${detail.gloss} · ${detail.dominant_cm_code} · PA: ${detail.location_primary}${mirrored ? " · Canhoto" : ""}`}
                />
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((prev) => !prev)}
                    className="rounded-md bg-slate-900 px-3 py-1.5 font-medium text-white hover:bg-slate-800"
                  >
                    {isPlaying ? "Pausar" : "Reproduzir"}
                  </button>

                  {([0.5, 1, 1.5] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSpeed(s)}
                      className={`rounded-md border px-2 py-1 font-medium ${
                        speed === s
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700"
                      }`}
                    >
                      {s}x
                    </button>
                  ))}

                  <div className="ml-auto flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        ["front", "Frontal"],
                        ["angle45", "45°"],
                        ["firstPersonRight", "1ª Pessoa"],
                      ] as const
                    ).map(([presetKey, presetLabel]) => (
                      <button
                        key={presetKey}
                        type="button"
                        onClick={() => setCameraPreset(presetKey)}
                        className={`rounded-md border px-2 py-1 font-medium ${
                          cameraPreset === presetKey
                            ? "border-blue-700 bg-blue-50 text-blue-900"
                            : "border-slate-200 bg-slate-50 text-slate-700"
                        }`}
                      >
                        {presetLabel}
                      </button>
                    ))}
                    <label className="flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-slate-700">
                      <input
                        type="checkbox"
                        checked={mirrored}
                        onChange={(e) => setMirrored(e.target.checked)}
                        className="accent-blue-700"
                      />
                      <span>Canhoto</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-slate-700">
                      <input
                        type="checkbox"
                        checked={showTrail}
                        onChange={(e) => setShowTrail(e.target.checked)}
                        className="accent-blue-700"
                      />
                      <span>Trilha</span>
                    </label>
                  </div>
                </div>
              </div>

              <article className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-xl font-semibold text-slate-900">
                        {detail.primary_lemma ?? detail.gloss}
                      </h2>
                      <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-medium text-white">
                        {detail.gloss}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">
                      Sinônimos / Lemas: {detail.lemmas.join(", ")} · Classe:{" "}
                      <code>{detail.grammatical_cat}</code> · Regiões:{" "}
                      <code>{detail.regions.join(", ")}</code>
                    </p>
                  </div>
                  <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900">
                    {detail.review_status}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-slate-800">{detail.definition_pt}</p>

                {detail.iconicity_note ? (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                    <strong className="text-slate-900">Nota de Iconicidade / Estrutura:</strong>{" "}
                    {detail.iconicity_note}
                  </div>
                ) : null}

                {detail.usage_examples.length > 0 ? (
                  <div className="flex flex-col gap-1.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Exemplos de Uso
                    </h3>
                    {detail.usage_examples.map((ex, idx) => (
                      <div
                        key={`${detail.variant_code}-ex-${idx}`}
                        className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs"
                      >
                        <p className="text-slate-800">{ex.pt}</p>
                        <p className="mt-0.5 font-mono text-blue-800">{ex.gloss}</p>
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* Exact Minimal Pairs */}
                <div className="flex flex-col gap-2 border-t border-slate-100 pt-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Pares Mínimos Exatos (1 parâmetro distinto)
                  </h3>
                  {detail.minimal_pairs.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {detail.minimal_pairs.map((mp) => (
                        <button
                          key={mp.variant_code}
                          type="button"
                          onClick={() => setSelectedCode(mp.variant_code)}
                          className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-left text-xs transition hover:border-blue-400"
                        >
                          <p className="font-semibold text-blue-950">
                            {mp.primary_lemma ?? mp.gloss}{" "}
                            <span className="font-mono text-[11px] text-blue-700">
                              ({mp.gloss})
                            </span>
                          </p>
                          <p className="mt-0.5 text-[11px] text-blue-800">
                            {PARAM_LABELS[mp.differing_parameter] ?? mp.differing_parameter}:{" "}
                            <code>{mp.source_value}</code> → <code>{mp.target_value}</code>
                          </p>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Nenhum par mínimo exato cadastrado no catálogo atual para esta variante.
                    </p>
                  )}
                </div>
              </article>

              {/* Academic Notation Inspector (SiGML / HamNoSys / JSON v1.1) */}
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Notação Fonológica Determinística
                  </h3>
                  <div className="flex gap-1 text-xs">
                    {(["sigml", "hamnosys", "json"] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setNotationTab(tab)}
                        className={`rounded-md border px-2.5 py-1 font-medium uppercase ${
                          notationTab === tab
                            ? "border-slate-900 bg-slate-900 text-white"
                            : "border-slate-200 bg-slate-50 text-slate-700"
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                </div>

                <pre className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800">
                  {notationTab === "sigml"
                    ? detail.sigml_xml
                    : notationTab === "hamnosys"
                      ? detail.hamnosys_str
                      : JSON.stringify(detail.phonology_json, null, 2)}
                </pre>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Selecione um sinal à esquerda para visualizar definição, Pares Mínimos e SiGML.
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

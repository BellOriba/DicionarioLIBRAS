"use client";

import {
  type CameraPresetKey,
  type HandPoseMap,
  createPhonologyPreviewSampler,
} from "@libras/avatar-engine";
import { CheckCircle2, Pause, Play, Search } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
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

interface HandshapeOption {
  code: string;
  label_pt: string;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const QUICK_QUERIES = [
  { label: "Banco", value: "banco" },
  { label: "Fui", value: "fui" },
  { label: "Sábado", value: "sabado" },
  { label: "Auxiliar", value: "auxiliar" },
  { label: "Obrigado", value: "obrigado" },
] as const;

function toTitleCase(value: string): string {
  return value
    .trim()
    .split(/\s+/)
    .map((word) =>
      word.length > 0
        ? word.charAt(0).toLocaleUpperCase("pt-BR") + word.slice(1).toLocaleLowerCase("pt-BR")
        : "",
    )
    .join(" ");
}

const PARAM_LABELS: Record<string, string> = {
  dominant_cm_start: "Configuração de Mão (CM)",
  location_primary: "Ponto de Articulação (PA)",
  movement_type: "Movimento (M)",
  palm_orientation: "Orientação da Palma (Or)",
  handedness: "Número de Mãos",
  nmf_tags: "Expressão Não-Manual (ENM)",
};

const REVIEW_STATUS_LABELS: Record<string, string> = {
  verified_deaf: "Verificado",
  verified_linguist: "Revisado",
  draft: "Em revisão",
};

function DicionarioContent() {
  const searchParams = useSearchParams();
  const initialQ = searchParams.get("q") ?? "";
  const initialSign = searchParams.get("sign");

  const [query, setQuery] = useState(initialQ);
  const [cmFilter, setCmFilter] = useState("");
  const [locationFilter, setLocationFilter] = useState("");
  const [movementFilter, setMovementFilter] = useState("");
  const [handednessFilter, setHandednessFilter] = useState("");
  const [handshapeOptions, setHandshapeOptions] = useState<HandshapeOption[]>([]);

  const [results, setResults] = useState<SignSummary[]>([]);
  const [resolvedIrregulars, setResolvedIrregulars] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedCode, setSelectedCode] = useState<string | null>(initialSign);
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

  // Sync URL query params when navigating from Home or SearchBar
  useEffect(() => {
    const qParam = searchParams.get("q");
    const signParam = searchParams.get("sign");
    if (qParam !== null) {
      setQuery(qParam);
    }
    if (signParam) {
      setSelectedCode(signParam);
    }
  }, [searchParams]);

  // Load canonical 79 handshapes for the reverse phonological CM filter
  useEffect(() => {
    let cancelled = false;
    async function loadHandshapes() {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/handshapes?limit=100`);
        if (!res.ok) return;
        const data = (await res.json()) as { items: HandshapeOption[] };
        if (!cancelled) {
          setHandshapeOptions(data.items);
        }
      } catch {
        // Non-blocking: search remains usable without CM list
      }
    }
    loadHandshapes();
    return () => {
      cancelled = true;
    };
  }, []);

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
        if (cmFilter) params.set("cm_code", cmFilter);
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
          setSelectedCode((prev) => {
            if (prev && data.items.some((item) => item.variant_code === prev)) {
              return prev;
            }
            return data.items[0]?.variant_code ?? null;
          });
          if (data.items.length === 0) {
            setDetail(null);
          }
        }
      } catch {
        if (!cancelled) {
          setError(
            "Serviço de consulta temporariamente indisponível. Tente novamente em instantes.",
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
  }, [query, cmFilter, locationFilter, movementFilter, handednessFilter]);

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

  const hasActiveFilters = Boolean(
    query.trim() || cmFilter || locationFilter || movementFilter || handednessFilter,
  );

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-8">
      <header className="flex flex-col gap-1 border-b border-[var(--border-default)] pb-4">
        <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--text-primary)]">
          Dicionário de Libras
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Pesquisa em português com resolução de verbos irregulares, filtros fonológicos reversos,
          Pares Mínimos e transcrição em HamNoSys e SiGML.
        </p>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-[var(--status-error)]/30 bg-[var(--status-error)]/5 p-4 text-sm text-[var(--status-error)]"
        >
          <p className="font-semibold">Consulta indisponível</p>
          <p className="mt-1 text-xs">{error}</p>
        </div>
      ) : null}

      {/* Search & Reverse Phonological Filters */}
      <section className="flex flex-col gap-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
        <div className="flex h-12 items-center rounded border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 transition focus-within:border-[var(--brand-primary)] focus-within:bg-[var(--bg-surface)] focus-within:ring-2 focus-within:ring-[var(--brand-primary)]/15">
          <Search
            className="mr-2.5 h-4 w-4 shrink-0 text-[var(--text-muted)]"
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar em português (ex: banco, fui, sabado, auxiliar, obrigado)..."
            aria-label="Buscar sinal em português"
            className="h-full w-full bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Configuração de Mão"
            value={cmFilter}
            onChange={(e) => setCmFilter(e.target.value)}
            className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
          >
            <option value="">Configuração de Mão: Todas</option>
            {handshapeOptions.map((hs) => (
              <option key={hs.code} value={hs.code}>
                {hs.code} — {hs.label_pt}
              </option>
            ))}
          </select>

          <select
            aria-label="Ponto de Articulação"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
          >
            <option value="">Ponto de Articulação: Todos</option>
            <option value="testa">Ponto de Articulação: Testa</option>
            <option value="boca">Ponto de Articulação: Boca</option>
            <option value="espaco_neutro">Ponto de Articulação: Espaço Neutro</option>
          </select>

          <select
            aria-label="Movimento"
            value={movementFilter}
            onChange={(e) => setMovementFilter(e.target.value)}
            className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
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
            className="rounded border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:outline-none"
          >
            <option value="">Mãos: Todas</option>
            <option value="one_hand">1 Mão</option>
            <option value="two_sym">2 Mãos (Simétrico)</option>
            <option value="two_asym">2 Mãos (Assimétrico)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)]">Consultas rápidas:</span>
          {QUICK_QUERIES.map((term) => (
            <button
              key={term.value}
              type="button"
              onClick={() => {
                setQuery(term.value);
                setCmFilter("");
                setLocationFilter("");
                setMovementFilter("");
                setHandednessFilter("");
              }}
              className="rounded-sm border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1 font-medium text-[var(--brand-primary)] transition hover:border-[var(--brand-primary)]"
            >
              {term.label}
            </button>
          ))}

          {hasActiveFilters ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCmFilter("");
                setLocationFilter("");
                setMovementFilter("");
                setHandednessFilter("");
              }}
              className="rounded-sm px-2 py-1 text-[var(--accent-warm)] underline-offset-4 hover:underline"
            >
              Limpar filtros
            </button>
          ) : null}

          {resolvedIrregulars.length > 0 ? (
            <span className="ml-auto rounded-sm border border-[var(--brand-primary)]/25 bg-[var(--brand-primary)]/10 px-2.5 py-1 font-medium text-[var(--brand-primary)]">
              Forma irregular resolvida:{" "}
              <code className="font-mono">{resolvedIrregulars.join(", ")}</code>
            </span>
          ) : (
            <span className="ml-auto font-mono text-[var(--text-muted)]">
              {loading ? "Buscando..." : `${total} resultado(s)`}
            </span>
          )}
        </div>
      </section>

      {/* Results List + Detailed Entry View */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-2.5 lg:col-span-5">
          {results.map((item) => {
            const isSelected = item.variant_code === selectedCode;
            return (
              <button
                key={item.variant_code}
                type="button"
                onClick={() => setSelectedCode(item.variant_code)}
                className={`flex flex-col gap-1.5 rounded-md border p-4 text-left transition ${
                  isSelected
                    ? "border-[var(--brand-primary)] border-l-4 bg-[var(--bg-surface)]"
                    : "border-[var(--border-default)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]/50"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    {toTitleCase(item.primary_lemma ?? item.gloss)}
                  </span>
                  {item.primary_lemma &&
                  item.primary_lemma.toLowerCase() !== item.gloss.toLowerCase() ? (
                    <span className="rounded-sm bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] font-medium text-[var(--brand-primary)]">
                      {item.gloss}
                    </span>
                  ) : null}
                </div>
                <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  {item.definition_pt}
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5 text-[11px]">
                  <span className="rounded-sm border border-[var(--border-default)] bg-[var(--bg-page)] px-1.5 py-0.5 font-mono text-[var(--text-primary)]">
                    {item.dominant_cm_code}
                  </span>
                  <span className="rounded-sm border border-[var(--border-default)] bg-[var(--bg-page)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                    Ponto de Articulação: {item.location_primary}
                  </span>
                  <span className="rounded-sm border border-[var(--border-default)] bg-[var(--bg-page)] px-1.5 py-0.5 text-[var(--text-secondary)]">
                    {item.grammatical_cat}
                  </span>
                </div>
              </button>
            );
          })}

          {!loading && results.length === 0 ? (
            <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-6 text-center text-sm text-[var(--text-secondary)]">
              Nenhum sinal encontrado com esses filtros.
            </div>
          ) : null}
        </div>

        {/* Right Detail Panel */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          {detail ? (
            <>
              {/* Integrated 3D Sign Player */}
              <div className="flex flex-col gap-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-3">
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
                  label={`${toTitleCase(detail.primary_lemma ?? detail.gloss)} · ${detail.dominant_cm_code} · Ponto de Articulação: ${detail.location_primary}${mirrored ? " · Canhoto" : ""}`}
                />
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded bg-[var(--brand-primary)] px-3 py-1.5 font-medium text-white transition hover:bg-[var(--brand-hover)]"
                  >
                    {isPlaying ? (
                      <Pause className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    ) : (
                      <Play className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    )}
                    <span>{isPlaying ? "Pausar" : "Reproduzir"}</span>
                  </button>

                  {([0.5, 1, 1.5] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSpeed(s)}
                      className={`rounded border px-2 py-1 font-mono font-medium transition ${
                        speed === s
                          ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                          : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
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
                        className={`rounded border px-2 py-1 font-medium transition ${
                          cameraPreset === presetKey
                            ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"
                            : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {presetLabel}
                      </button>
                    ))}
                    <label className="flex cursor-pointer items-center gap-1 rounded border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-1 text-[var(--text-primary)]">
                      <input
                        type="checkbox"
                        checked={mirrored}
                        onChange={(e) => setMirrored(e.target.checked)}
                        className="accent-[var(--brand-primary)]"
                      />
                      <span>Canhoto</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-1 rounded border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2 py-1 text-[var(--text-primary)]">
                      <input
                        type="checkbox"
                        checked={showTrail}
                        onChange={(e) => setShowTrail(e.target.checked)}
                        className="accent-[var(--brand-primary)]"
                      />
                      <span>Trilha</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* Lexicographic Entry Card */}
              <article className="flex flex-col gap-4 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-default)] pb-3">
                  <div>
                    <div className="flex items-baseline gap-2.5">
                      <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                        {toTitleCase(detail.primary_lemma ?? detail.gloss)}
                      </h2>
                      {detail.primary_lemma &&
                      detail.primary_lemma.toLowerCase() !== detail.gloss.toLowerCase() ? (
                        <span className="rounded-sm bg-[var(--brand-primary)] px-2 py-0.5 font-mono text-xs font-medium text-white">
                          {detail.gloss}
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-[var(--text-secondary)]">
                      <span>Sinônimos:</span>
                      {detail.lemmas.map((lemma, idx) => (
                        <span key={lemma}>
                          <button
                            type="button"
                            onClick={() => {
                              setQuery(lemma);
                              setCmFilter("");
                              setLocationFilter("");
                              setMovementFilter("");
                              setHandednessFilter("");
                            }}
                            className="font-medium text-[var(--brand-primary)] underline-offset-4 hover:underline"
                          >
                            {toTitleCase(lemma)}
                          </button>
                          {idx < detail.lemmas.length - 1 ? <span>,</span> : null}
                        </span>
                      ))}
                      <span>· Classe:</span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {toTitleCase(detail.grammatical_cat)}
                      </span>
                      <span>· Regiões:</span>
                      <span className="font-mono text-[var(--text-primary)]">
                        {detail.regions.join(", ")}
                      </span>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-sm border border-[var(--status-verified)]/30 bg-[var(--status-verified)]/10 px-2.5 py-1 text-xs font-medium text-[var(--status-verified)]">
                    <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    {REVIEW_STATUS_LABELS[detail.review_status] ?? detail.review_status}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-[var(--text-primary)]">
                  {detail.definition_pt}
                </p>

                {detail.iconicity_note ? (
                  <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                    <strong className="font-semibold text-[var(--text-primary)]">
                      Nota de Iconicidade / Estrutura:
                    </strong>{" "}
                    {detail.iconicity_note}
                  </div>
                ) : null}

                {detail.usage_examples.length > 0 ? (
                  <div className="flex flex-col gap-1.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                      Exemplos de Uso
                    </h3>
                    {detail.usage_examples.map((ex, idx) => (
                      <div
                        key={`${detail.variant_code}-ex-${idx}`}
                        className="rounded-md border border-[var(--border-default)] bg-[var(--bg-page)] p-2.5 text-xs"
                      >
                        <p className="text-[var(--text-primary)]">{ex.pt}</p>
                        <p className="mt-0.5 font-mono text-[var(--brand-primary)]">{ex.gloss}</p>
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* Exact Minimal Pairs */}
                <div className="flex flex-col gap-2 border-t border-[var(--border-default)] pt-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                    Pares Mínimos Exatos (1 parâmetro distinto)
                  </h3>
                  {detail.minimal_pairs.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {detail.minimal_pairs.map((mp) => (
                        <button
                          key={mp.variant_code}
                          type="button"
                          onClick={() => setSelectedCode(mp.variant_code)}
                          className="rounded-md border border-[var(--accent-warm)]/35 bg-[var(--accent-warm)]/5 px-3 py-2 text-left text-xs transition hover:border-[var(--accent-warm)]"
                        >
                          <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                            {toTitleCase(mp.primary_lemma ?? mp.gloss)}
                            {mp.primary_lemma &&
                            mp.primary_lemma.toLowerCase() !== mp.gloss.toLowerCase() ? (
                              <span className="ml-1 font-mono text-[11px] font-normal text-[var(--accent-warm)]">
                                ({mp.gloss})
                              </span>
                            ) : null}
                          </p>
                          <p className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                            {PARAM_LABELS[mp.differing_parameter] ?? mp.differing_parameter}:{" "}
                            <code className="font-mono text-[var(--text-primary)]">
                              {mp.source_value}
                            </code>{" "}
                            →{" "}
                            <code className="font-mono text-[var(--text-primary)]">
                              {mp.target_value}
                            </code>
                          </p>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--text-muted)]">
                      Nenhum par mínimo exato cadastrado no catálogo atual para esta variante.
                    </p>
                  )}
                </div>
              </article>

              {/* Academic Notation Inspector (SiGML / HamNoSys) */}
              <div className="flex flex-col gap-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                    Transcrição Fonológica
                  </h3>
                  <div className="flex gap-1 text-xs">
                    {(
                      [
                        ["sigml", "SiGML"],
                        ["hamnosys", "HamNoSys"],
                        ["json", "Parâmetros"],
                      ] as const
                    ).map(([tab, tabLabel]) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setNotationTab(tab)}
                        className={`rounded border px-2.5 py-1 text-xs font-medium transition ${
                          notationTab === tab
                            ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                            : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {tabLabel}
                      </button>
                    ))}
                  </div>
                </div>

                <pre className="max-h-72 overflow-auto rounded-md border border-[var(--border-default)] bg-[var(--bg-page)] p-3 font-mono text-xs text-[var(--text-primary)]">
                  {notationTab === "sigml"
                    ? detail.sigml_xml
                    : notationTab === "hamnosys"
                      ? detail.hamnosys_str
                      : JSON.stringify(detail.phonology_json, null, 2)}
                </pre>
              </div>
            </>
          ) : (
            <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-secondary)]">
              Selecione um sinal à esquerda para visualizar a animação 3D, definição, Pares Mínimos
              e notação SiGML.
            </div>
          )}
        </div>
      </section>
    </main>
  );
}

export default function DicionarioPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-4 py-8 sm:px-8">
          <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-8 text-sm text-[var(--text-secondary)]">
            Carregando dicionário...
          </div>
        </main>
      }
    >
      <DicionarioContent />
    </Suspense>
  );
}

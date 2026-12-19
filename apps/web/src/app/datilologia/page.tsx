"use client";

import {
  type HandPoseMap,
  PLAYBACK_SPEEDS,
  type PlaybackSpeed,
  compileFingerspellingTimeline,
  normalizeFingerspellingInput,
} from "@libras/avatar-engine";
import { Pause, Play, RotateCcw } from "lucide-react";
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FingerspellingViewport } from "../../components/avatar/FingerspellingViewport";

interface ApiHandshapeRow {
  code: string;
  pose_json: HandPoseMap;
}

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

const QUICK_EXAMPLES = ["LIBRAS", "CORAÇÃO", "CARRO", "HOJE", "PAZ", "EXEMPLO", "PASSO"] as const;

const QUIZ_WORDS = [
  "LIBRAS",
  "CASA",
  "HOJE",
  "PAZ",
  "CARRO",
  "CORAÇÃO",
  "AMIGO",
  "EXEMPLO",
  "PASSO",
  "LIVRO",
  "MUNDO",
  "JOGO",
  "KILO",
  "ZERO",
] as const;

const STREAK_STORAGE_KEY = "libras_fingerspelling_streak_v1";

export default function DatilologiaPage() {
  const [posesByCode, setPosesByCode] = useState<Record<string, HandPoseMap>>({});
  const [apiError, setApiError] = useState<string | null>(null);

  const [mode, setMode] = useState<"free" | "quiz">("free");
  const [inputText, setInputText] = useState("CORAÇÃO");
  const [quizTarget, setQuizTarget] = useState<string>("LIBRAS");
  const [quizAnswer, setQuizAnswer] = useState("");
  const [quizStatus, setQuizStatus] = useState<"idle" | "correct" | "wrong">("idle");
  const [streak, setStreak] = useState(0);

  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [mirrored, setMirrored] = useState(false);
  const [showTrail, setShowTrail] = useState(true);
  const [activeSegmentIdx, setActiveSegmentIdx] = useState(0);

  const timeRef = useRef(0);
  const scrubberRef = useRef<HTMLInputElement>(null);

  const activeText = mode === "free" ? inputText : quizTarget;
  const timeline = useMemo(() => compileFingerspellingTimeline(activeText), [activeText]);

  // Load persisted streak (100% localStorage, zero PII)
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STREAK_STORAGE_KEY);
      if (saved) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed >= 0) {
          setStreak(parsed);
        }
      }
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  }, []);

  // Load canonical 79 handshape poses from FastAPI
  useEffect(() => {
    let cancelled = false;
    async function loadPoses() {
      try {
        setApiError(null);
        const res = await fetch(`${API_BASE_URL}/api/v1/handshapes?limit=100`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as { items: ApiHandshapeRow[] };
        if (!cancelled) {
          const map: Record<string, HandPoseMap> = {};
          for (const item of data.items) {
            map[item.code] = item.pose_json;
          }
          setPosesByCode(map);
        }
      } catch {
        if (!cancelled) {
          setApiError(
            "Não foi possível carregar as poses do alfabeto manual no momento. Tente novamente em instantes.",
          );
        }
      }
    }
    loadPoses();
    return () => {
      cancelled = true;
    };
  }, []);

  // Reset timeline on text/mode change
  useEffect(() => {
    if (timeline.normalizedText.length >= 0) {
      timeRef.current = 0;
      setActiveSegmentIdx(0);
      if (scrubberRef.current) {
        scrubberRef.current.value = "0";
      }
    }
  }, [timeline.normalizedText]);

  // Zero-rerender requestAnimationFrame clock
  useEffect(() => {
    if (!isPlaying || timeline.segments.length === 0) {
      return;
    }
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      let next = timeRef.current + dt * speed;
      if (next >= timeline.durationSec) {
        next %= timeline.durationSec;
      }
      timeRef.current = next;

      if (scrubberRef.current) {
        scrubberRef.current.value = next.toFixed(2);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed, timeline]);

  const handleSegmentChange = useCallback((idx: number) => {
    setActiveSegmentIdx(idx);
  }, []);

  const pickNextQuizWord = useCallback((current: string) => {
    const candidates = QUIZ_WORDS.filter((w) => w !== current);
    const next = candidates[Math.floor(Math.random() * candidates.length)] ?? "LIBRAS";
    setQuizTarget(next);
    setQuizAnswer("");
    setQuizStatus("idle");
    setIsPlaying(true);
    timeRef.current = 0;
  }, []);

  const handleQuizSubmit = (e: FormEvent) => {
    e.preventDefault();
    const expected = normalizeFingerspellingInput(quizTarget);
    const actual = normalizeFingerspellingInput(quizAnswer);

    if (actual === expected) {
      setQuizStatus("correct");
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      try {
        window.localStorage.setItem(STREAK_STORAGE_KEY, String(nextStreak));
      } catch {
        // Ignore storage errors
      }
    } else {
      setQuizStatus("wrong");
      setStreak(0);
      try {
        window.localStorage.setItem(STREAK_STORAGE_KEY, "0");
      } catch {
        // Ignore storage errors
      }
    }
  };

  const activeSegment = timeline.segments[activeSegmentIdx] ?? null;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-default)] pb-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Treinador de Datilologia 3D
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Alfabeto manual completo com letras estáticas, movimentos próprios (
            <code className="font-mono text-xs text-[var(--text-primary)]">H, J, K, X, Z, Ç</code>)
            e deslocamento lateral para letras dobradas (
            <code className="font-mono text-xs text-[var(--text-primary)]">RR, SS</code>).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMode("free");
              setIsPlaying(true);
            }}
            aria-pressed={mode === "free"}
            className={`rounded border px-3.5 py-2 text-xs font-medium transition ${
              mode === "free"
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Modo Soletrador
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("quiz");
              pickNextQuizWord(quizTarget);
            }}
            aria-pressed={mode === "quiz"}
            className={`rounded border px-3.5 py-2 text-xs font-medium transition ${
              mode === "quiz"
                ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            Modo Treino / Quiz
          </button>
        </div>
      </header>

      {apiError ? (
        <div
          role="alert"
          className="rounded-md border border-[var(--status-error)]/30 bg-[var(--status-error)]/5 p-4 text-sm text-[var(--status-error)]"
        >
          <p className="font-semibold">Serviço indisponível</p>
          <p className="mt-1 text-xs">{apiError}</p>
        </div>
      ) : null}

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: 3D Fingerspelling Viewport + Playback Controls */}
        <div className="flex flex-col gap-3 lg:col-span-7">
          <FingerspellingViewport
            timeline={timeline}
            timeRef={timeRef}
            posesByCode={posesByCode}
            mirrored={mirrored}
            showTrail={showTrail}
            onSegmentChange={handleSegmentChange}
            className="h-[400px] w-full sm:h-[440px]"
            label={
              mode === "quiz" && quizStatus === "idle"
                ? `Quiz · Observe a soletração${mirrored ? " · Canhoto" : ""}`
                : `${activeSegment?.char && !activeSegment.isPause ? `Letra ${activeSegment.char}` : "Pausa"}${mirrored ? " · Canhoto" : ""}`
            }
          />

          <div className="flex flex-col gap-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded bg-[var(--brand-primary)] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--brand-hover)]"
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{isPlaying ? "Pausar" : "Reproduzir"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  timeRef.current = 0;
                  if (scrubberRef.current) {
                    scrubberRef.current.value = "0";
                  }
                  setIsPlaying(true);
                }}
                className="inline-flex items-center gap-1 rounded border border-[var(--border-default)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                <span>Reiniciar</span>
              </button>

              <fieldset
                className="ml-auto flex items-center gap-1 border-0 p-0"
                aria-label="Velocidade"
              >
                {PLAYBACK_SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    aria-pressed={speed === s}
                    className={`rounded border px-2 py-1 font-mono text-xs font-medium transition ${
                      speed === s
                        ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                        : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </fieldset>
            </div>

            <input
              ref={scrubberRef}
              type="range"
              min={0}
              max={timeline.durationSec}
              step={0.01}
              defaultValue={0}
              aria-label="Linha do tempo da datilologia"
              onChange={(e) => {
                setIsPlaying(false);
                timeRef.current = Number(e.target.value);
              }}
              className="w-full accent-[var(--brand-primary)]"
            />

            <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border-default)] pt-2.5 text-xs text-[var(--text-secondary)]">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={mirrored}
                  onChange={(e) => setMirrored(e.target.checked)}
                  className="accent-[var(--brand-primary)]"
                />
                <span>Modo Canhoto</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={showTrail}
                  onChange={(e) => setShowTrail(e.target.checked)}
                  className="accent-[var(--brand-primary)]"
                />
                <span>Trilha de Movimento (J, Z, K, X, Ç e RR/SS)</span>
              </label>
            </div>
          </div>
        </div>

        {/* Right: Free Speller OR 100%-Visual Quiz Panel */}
        <aside className="flex flex-col gap-4 lg:col-span-5">
          {mode === "free" ? (
            <>
              <div className="flex flex-col gap-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
                <label className="flex flex-col gap-1.5 text-xs font-medium text-[var(--text-secondary)]">
                  <span>Palavra ou frase para soletrar em Libras</span>
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Digite uma palavra (ex: CORAÇÃO, CARRO, HOJE)..."
                    className="rounded border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                  />
                </label>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_EXAMPLES.map((word) => (
                    <button
                      key={word}
                      type="button"
                      onClick={() => {
                        setInputText(word);
                        setIsPlaying(true);
                      }}
                      className="rounded-sm border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--brand-primary)] transition hover:border-[var(--brand-primary)]"
                    >
                      {word}
                    </button>
                  ))}
                </div>
              </div>

              {/* Letter-by-letter timeline pills */}
              <div className="flex flex-col gap-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Sequência Ativa
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {timeline.segments.map((seg) => {
                    const isActive = seg.index === activeSegmentIdx;
                    if (seg.isPause) {
                      return (
                        <span
                          key={seg.index}
                          className="flex h-10 w-5 items-center justify-center text-xs text-[var(--text-muted)]"
                        >
                          ·
                        </span>
                      );
                    }
                    return (
                      <button
                        key={seg.index}
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          timeRef.current = seg.startSec + 0.05;
                          setActiveSegmentIdx(seg.index);
                          if (scrubberRef.current) {
                            scrubberRef.current.value = timeRef.current.toFixed(2);
                          }
                        }}
                        className={`flex h-10 min-w-10 flex-col items-center justify-center rounded border px-2 font-mono text-sm font-semibold transition ${
                          isActive
                            ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                            : seg.isDynamic
                              ? "border-[var(--accent-warm)]/40 bg-[var(--accent-warm)]/10 text-[var(--accent-warm)] hover:border-[var(--accent-warm)]"
                              : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                        }`}
                      >
                        <span>{seg.char}</span>
                      </button>
                    );
                  })}
                </div>

                {activeSegment ? (
                  <div className="rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-[var(--text-primary)]">
                        {activeSegment.isPause ? "PAUSA" : `Letra ${activeSegment.char}`}
                      </span>
                      {activeSegment.cmCode ? (
                        <span className="rounded-sm border border-[var(--border-default)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-primary)]">
                          {activeSegment.cmCode}
                        </span>
                      ) : null}
                      {activeSegment.isDynamic ? (
                        <span className="rounded-sm bg-[var(--accent-warm)]/15 px-1.5 py-0.5 text-[11px] font-medium text-[var(--accent-warm)]">
                          Dinâmica
                        </span>
                      ) : !activeSegment.isPause ? (
                        <span className="rounded-sm bg-[var(--bg-surface)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                          Estática
                        </span>
                      ) : null}
                      {activeSegment.isDoubleRepeat ? (
                        <span className="rounded-sm bg-[var(--status-warning)]/15 px-1.5 py-0.5 text-[11px] font-medium text-[var(--status-warning)]">
                          Deslocamento (dobrada)
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1.5 leading-relaxed text-[var(--text-secondary)]">
                      {activeSegment.motionNotePt}
                    </p>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-4 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Treino de Leitura
                </h2>
                <span className="rounded-sm border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono text-xs font-semibold text-[var(--brand-primary)]">
                  Sequência: {streak}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
                Observe a palavra soletrada em 3D ao lado (ajuste a velocidade se precisar) e digite
                o que foi sinalizado. O feedback é 100% visual e os acentos são normalizados
                automaticamente, mantendo o <code className="font-mono">Ç</code>.
              </p>

              <form onSubmit={handleQuizSubmit} className="flex flex-col gap-3">
                <input
                  type="text"
                  value={quizAnswer}
                  onChange={(e) => setQuizAnswer(e.target.value)}
                  placeholder="Digite a palavra observada..."
                  className="rounded border border-[var(--border-strong)] bg-[var(--bg-page)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--brand-primary)] focus:bg-[var(--bg-surface)] focus:outline-none"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 rounded bg-[var(--brand-primary)] px-4 py-2 text-sm font-medium text-white transition hover:bg-[var(--brand-hover)]"
                  >
                    Verificar Resposta
                  </button>
                  <button
                    type="button"
                    onClick={() => pickNextQuizWord(quizTarget)}
                    className="rounded border border-[var(--border-default)] bg-[var(--bg-subtle)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                  >
                    Próxima →
                  </button>
                </div>
              </form>

              {quizStatus === "correct" ? (
                <output className="block rounded-md border-2 border-[var(--status-verified)] bg-[var(--status-verified)]/10 p-4 text-sm text-[var(--status-verified)]">
                  <p className="font-semibold">Correto!</p>
                  <p className="mt-1 font-mono text-xs">
                    Palavra: <strong>{quizTarget}</strong>
                  </p>
                </output>
              ) : quizStatus === "wrong" ? (
                <output className="block rounded-md border-2 border-[var(--status-error)] bg-[var(--status-error)]/10 p-4 text-sm text-[var(--status-error)]">
                  <p className="font-semibold">Ainda não foi essa — tente observar novamente</p>
                  <p className="mt-1 font-mono text-xs">
                    Sua resposta: <strong>{normalizeFingerspellingInput(quizAnswer) || "—"}</strong>{" "}
                    · Esperado: <strong>{normalizeFingerspellingInput(quizTarget)}</strong>
                  </p>
                </output>
              ) : null}
            </div>
          )}
        </aside>
      </section>
    </main>
  );
}

"use client";

import {
  type HandPoseMap,
  PLAYBACK_SPEEDS,
  type PlaybackSpeed,
  compileFingerspellingTimeline,
  normalizeFingerspellingInput,
} from "@libras/avatar-engine";
import Link from "next/link";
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
      } catch (err) {
        if (!cancelled) {
          setApiError(
            err instanceof Error
              ? `Não foi possível carregar as poses da API (${API_BASE_URL}): ${err.message}`
              : "Erro ao carregar poses da API.",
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
            <span className="font-medium text-slate-500">Sprint 2 — Datilologia 3D</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Treinador de Datilologia 3D (Híbrido)
          </h1>
          <p className="text-sm text-slate-600">
            21 poses estáticas + 6 micro-animações intrínsecas (<code>H, J, K, X, Z, Ç</code>) +
            regra de deslocamento lateral para letras dobradas (<code>RR, SS</code>).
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
            className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
              mode === "free"
                ? "border-slate-900 bg-slate-900 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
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
            className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition ${
              mode === "quiz"
                ? "border-blue-700 bg-blue-700 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Modo Treino / Quiz
          </button>
        </div>
      </header>

      {apiError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <p className="font-semibold">API indisponível</p>
          <p className="mt-1 text-xs text-red-800">{apiError}</p>
          <p className="mt-2 font-mono text-xs text-red-700">
            Inicie o backend com: <code>make dev-api</code>.
          </p>
        </div>
      ) : null}

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: 3D Fingerspelling Viewport + Playback Controls */}
        <div className="flex flex-col gap-3 lg:col-span-7">
          <FingerspellingViewport
            timeline={timeline}
            timeRef={timeRef}
            posesByCode={posesByCode}
            mirrored={mirrored}
            showTrail={showTrail}
            onSegmentChange={handleSegmentChange}
            className="h-[420px] w-full sm:h-[460px]"
            label={
              mode === "quiz" && quizStatus === "idle"
                ? `Quiz · Observe a soletração${mirrored ? " · Canhoto" : ""}`
                : `${activeSegment?.char && !activeSegment.isPause ? `Letra ${activeSegment.char}` : "Pausa"}${mirrored ? " · Canhoto" : ""}`
            }
          />

          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-slate-800"
              >
                {isPlaying ? "Pausar" : "Reproduzir"}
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
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Reiniciar
              </button>

              <fieldset className="flex items-center gap-1 border-0 p-0" aria-label="Velocidade">
                {PLAYBACK_SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    aria-pressed={speed === s}
                    className={`rounded-md border px-2 py-1 text-xs font-medium transition ${
                      speed === s
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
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
              className="w-full accent-blue-700"
            />

            <div className="flex flex-wrap items-center gap-4 border-t border-slate-100 pt-2 text-xs text-slate-700">
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={mirrored}
                  onChange={(e) => setMirrored(e.target.checked)}
                  className="accent-blue-700"
                />
                <span>Modo Canhoto (scale.x = -1)</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={showTrail}
                  onChange={(e) => setShowTrail(e.target.checked)}
                  className="accent-blue-700"
                />
                <span>Trilha de Movimento Line2 (útil para J, Z, K, X, Ç e RR/SS)</span>
              </label>
            </div>
          </div>
        </div>

        {/* Right: Free Speller OR 100%-Visual Quiz Panel */}
        <aside className="flex flex-col gap-4 lg:col-span-5">
          {mode === "free" ? (
            <>
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-700">
                  <span>Palavra ou frase para soletrar em LIBRAS</span>
                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder="Digite uma palavra (ex: CORAÇÃO, CARRO, HOJE)..."
                    className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none"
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
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                    >
                      {word}
                    </button>
                  ))}
                </div>
              </div>

              {/* Letter-by-letter timeline pills */}
              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
                <h2 className="text-sm font-semibold text-slate-900">Sequência Ativa</h2>
                <div className="flex flex-wrap gap-1.5">
                  {timeline.segments.map((seg) => {
                    const isActive = seg.index === activeSegmentIdx;
                    if (seg.isPause) {
                      return (
                        <span
                          key={seg.index}
                          className="flex h-10 w-5 items-center justify-center text-xs text-slate-400"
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
                        className={`flex h-10 min-w-10 flex-col items-center justify-center rounded-lg border px-2 font-mono text-sm font-semibold transition ${
                          isActive
                            ? "border-blue-700 bg-blue-700 text-white"
                            : seg.isDynamic
                              ? "border-blue-200 bg-blue-50 text-blue-900 hover:border-blue-400"
                              : "border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-300"
                        }`}
                      >
                        <span>{seg.char}</span>
                      </button>
                    );
                  })}
                </div>

                {activeSegment ? (
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-slate-900">
                        {activeSegment.isPause ? "PAUSA" : `Letra ${activeSegment.char}`}
                      </span>
                      {activeSegment.cmCode ? (
                        <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[11px] text-slate-800">
                          {activeSegment.cmCode}
                        </span>
                      ) : null}
                      {activeSegment.isDynamic ? (
                        <span className="rounded bg-blue-100 px-1.5 py-0.5 text-[11px] font-medium text-blue-800">
                          Dinâmica
                        </span>
                      ) : !activeSegment.isPause ? (
                        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[11px] font-medium text-slate-700">
                          Estática
                        </span>
                      ) : null}
                      {activeSegment.isDoubleRepeat ? (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
                          Deslocamento (dobrada)
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-slate-600">{activeSegment.motionNotePt}</p>
                  </div>
                ) : null}
              </div>
            </>
          ) : (
            <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  Treino de Leitura (Feedback 100% Visual)
                </h2>
                <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800">
                  Sequência: {streak}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-slate-600">
                Observe a palavra soletrada em 3D ao lado (ajuste a velocidade se precisar) e digite
                o que foi sinalizado. Acentos são normalizados automaticamente, mantendo o{" "}
                <code>Ç</code>.
              </p>

              <form onSubmit={handleQuizSubmit} className="flex flex-col gap-3">
                <input
                  type="text"
                  value={quizAnswer}
                  onChange={(e) => setQuizAnswer(e.target.value)}
                  placeholder="Digite a palavra observada..."
                  className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:bg-white focus:outline-none"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="flex-1 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-800"
                  >
                    Verificar Resposta
                  </button>
                  <button
                    type="button"
                    onClick={() => pickNextQuizWord(quizTarget)}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Próxima →
                  </button>
                </div>
              </form>

              {quizStatus === "correct" ? (
                <output className="block rounded-xl border-2 border-emerald-500 bg-emerald-50 p-4 text-sm text-emerald-900">
                  <p className="font-semibold">Correto!</p>
                  <p className="mt-1 font-mono text-xs">
                    Palavra: <strong>{quizTarget}</strong>
                  </p>
                </output>
              ) : quizStatus === "wrong" ? (
                <output className="block rounded-xl border-2 border-red-500 bg-red-50 p-4 text-sm text-red-900">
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

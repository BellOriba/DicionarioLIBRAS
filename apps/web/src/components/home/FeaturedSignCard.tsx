"use client";

import { ArrowRight, CheckCircle2, Pause, Play } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AvatarViewport } from "../avatar/AvatarViewport";

const FEATURED_SYNONYMS = [
  { label: "Agradecer", query: "agradecer" },
  { label: "Grato", query: "grato" },
  { label: "Valeu", query: "valeu" },
] as const;

const SIGN_DURATION_SEC = 1.8;

/**
 * Featured Sign card ("Sinal em Destaque") for the Home page,
 * embedding a live 3D preview with zero-rerender timeline scrubber
 * inside the shared <GlobalCanvas>.
 */
export function FeaturedSignCard() {
  const [isPlaying, setIsPlaying] = useState(true);
  const timeRef = useRef(0);
  const scrubberRef = useRef<HTMLInputElement>(null);
  const timeLabelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!isPlaying) {
      return;
    }
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const next = timeRef.current + dt;
      const wrapped = next >= SIGN_DURATION_SEC ? next % SIGN_DURATION_SEC : next;
      timeRef.current = wrapped;

      if (scrubberRef.current) {
        scrubberRef.current.value = wrapped.toFixed(2);
      }
      if (timeLabelRef.current) {
        timeLabelRef.current.textContent = `${wrapped.toFixed(1)}s`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying]);

  return (
    <div className="flex h-full flex-col justify-between rounded-md border border-[var(--border-default)] border-l-4 border-l-[var(--brand-primary)] bg-[var(--bg-surface)] p-5">
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-default)] pb-2.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Sinal em Destaque
          </span>
          <span className="inline-flex items-center gap-1 rounded-sm border border-[var(--status-verified)]/30 bg-[var(--status-verified)]/10 px-2 py-0.5 text-[11px] font-medium text-[var(--status-verified)]">
            <CheckCircle2 className="h-3 w-3" strokeWidth={1.75} aria-hidden="true" />
            Verificado
          </span>
        </div>

        {/* Live 3D Sign Preview + Timeline Scrubber */}
        <div className="flex flex-col gap-2">
          <AvatarViewport
            signId="OBRIGADO"
            timeRef={timeRef}
            cameraPreset="front"
            mirrored={false}
            highlightHands={false}
            showTrail={false}
            className="h-48 w-full"
          />

          <div className="flex items-center gap-2.5 rounded border border-[var(--border-default)] bg-[var(--bg-subtle)] px-2.5 py-1.5">
            <button
              type="button"
              onClick={() => setIsPlaying((prev) => !prev)}
              aria-label={isPlaying ? "Pausar animação 3D" : "Reproduzir animação 3D"}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded bg-[var(--brand-primary)] text-white transition hover:bg-[var(--brand-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Play className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>

            <input
              ref={scrubberRef}
              type="range"
              min={0}
              max={SIGN_DURATION_SEC}
              step={0.01}
              defaultValue={0}
              aria-label="Linha do tempo do sinal em destaque"
              onChange={(e) => {
                const val = Number(e.target.value);
                setIsPlaying(false);
                timeRef.current = val;
                if (timeLabelRef.current) {
                  timeLabelRef.current.textContent = `${val.toFixed(1)}s`;
                }
              }}
              className="h-1.5 w-full cursor-pointer accent-[var(--brand-primary)]"
            />

            <span
              ref={timeLabelRef}
              className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]"
            >
              0.0s
            </span>
          </div>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            <Link
              href="/dicionario?sign=OBRIGADO_BR_STD"
              className="transition hover:text-[var(--brand-primary)] hover:underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
            >
              Obrigado
            </Link>
          </h2>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            Interjeição · Configuração de Mão: B Plana · Ponto de Articulação: Testa · 1 Mão
          </p>
        </div>

        <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
          1. Expressão de agradecimento. Realizado com a mão plana tocando a testa e movendo-se em
          arco frontal, acompanhado de leve aceno afirmativo.
        </p>

        <div className="flex flex-wrap items-center gap-x-1 text-xs">
          <span className="font-medium text-[var(--text-secondary)]">Sinônimos:</span>
          {FEATURED_SYNONYMS.map((syn, idx) => (
            <span key={syn.query}>
              <Link
                href={`/dicionario?q=${encodeURIComponent(syn.query)}`}
                className="font-medium text-[var(--brand-primary)] underline-offset-4 hover:underline"
              >
                {syn.label}
              </Link>
              {idx < FEATURED_SYNONYMS.length - 1 ? (
                <span className="text-[var(--text-muted)]">,</span>
              ) : null}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-4 border-t border-[var(--border-default)] pt-3">
        <Link
          href="/dicionario?sign=OBRIGADO_BR_STD"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--brand-primary)] underline-offset-4 transition hover:text-[var(--brand-hover)] hover:underline"
        >
          <span>Ver ficha completa</span>
          <ArrowRight className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}

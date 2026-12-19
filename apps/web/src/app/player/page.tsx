"use client";

import {
  CAMERA_PRESETS,
  type CameraPresetKey,
  DEMO_SIGNS,
  type DemoSignId,
  PLAYBACK_SPEEDS,
  type PlaybackSpeed,
} from "@libras/avatar-engine";
import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { AvatarViewport } from "../../components/avatar/AvatarViewport";

const PRESET_KEYS = Object.keys(CAMERA_PRESETS) as CameraPresetKey[];
const SIGN_KEYS = Object.keys(DEMO_SIGNS) as DemoSignId[];

export default function PlayerDemoPage() {
  const [signId, setSignId] = useState<DemoSignId>("OBRIGADO");
  const [cameraPreset, setCameraPreset] = useState<CameraPresetKey>("front");
  const [isPlaying, setIsPlaying] = useState(true);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);
  const [mirrored, setMirrored] = useState(false);
  const [showTrail, setShowTrail] = useState(true);
  const [highlightHands, setHighlightHands] = useState(false);
  const [loopAB, setLoopAB] = useState(false);
  const [loopStart, setLoopStart] = useState(0.4);
  const [loopEnd, setLoopEnd] = useState(1.3);

  // Mutable timeline ref updated at 60fps without React re-renders
  const timeRef = useRef(0);
  const scrubberRef = useRef<HTMLInputElement>(null);
  const timeLabelRef = useRef<HTMLSpanElement>(null);

  const sign = DEMO_SIGNS[signId];
  const duration = sign.durationSec;

  // Reset timeline when switching signs
  useEffect(() => {
    timeRef.current = 0;
    if (scrubberRef.current) {
      scrubberRef.current.value = "0";
    }
    if (timeLabelRef.current) {
      timeLabelRef.current.textContent = `0.00s / ${duration.toFixed(2)}s`;
    }
    setLoopStart(Number((duration * 0.25).toFixed(2)));
    setLoopEnd(Number((duration * 0.72).toFixed(2)));
  }, [duration]);

  // Zero-rerender requestAnimationFrame clock updating DOM scrubber & timeRef directly
  useEffect(() => {
    if (!isPlaying) {
      return;
    }
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      let next = timeRef.current + dt * speed;
      if (loopAB && loopEnd > loopStart) {
        if (next < loopStart || next >= loopEnd) {
          next = loopStart;
        }
      } else if (next >= duration) {
        next %= duration;
      }

      timeRef.current = next;
      if (scrubberRef.current) {
        scrubberRef.current.value = next.toFixed(2);
      }
      if (timeLabelRef.current) {
        timeLabelRef.current.textContent = `${next.toFixed(2)}s / ${duration.toFixed(2)}s`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, speed, duration, loopAB, loopStart, loopEnd]);

  // Keyboard shortcuts (WCAG / keyboard-first navigation)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (event.key.toLowerCase() === "m") {
        setMirrored((prev) => !prev);
      } else if (event.key.toLowerCase() === "t") {
        setShowTrail((prev) => !prev);
      } else if (event.key >= "1" && event.key <= "6") {
        const preset = PRESET_KEYS[Number(event.key) - 1];
        if (preset) {
          setCameraPreset(preset);
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-default)] pb-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            Visualizador 3D de Sinais
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Visualização tridimensional com múltiplos ângulos de câmera, visão em 1ª pessoa,
            controle de velocidade, modo canhoto e trilha de movimento.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {SIGN_KEYS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setSignId(id)}
              aria-pressed={signId === id}
              className={`rounded border px-3 py-1.5 font-mono text-xs font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)] ${
                signId === id
                  ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                  : "border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
              }`}
            >
              {DEMO_SIGNS[id].gloss}
            </button>
          ))}
        </div>
      </header>

      {/* Dual <View> layout sharing ONE single WebGL context */}
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-8">
          <AvatarViewport
            signId={signId}
            timeRef={timeRef}
            cameraPreset={cameraPreset}
            mirrored={mirrored}
            highlightHands={highlightHands}
            showTrail={showTrail}
            className="h-[420px] w-full sm:h-[480px]"
            label={`Principal · ${CAMERA_PRESETS[cameraPreset].label}${mirrored ? " · Canhoto" : ""}`}
          />

          {/* Playback & Scrubber Bar */}
          <div className="flex flex-col gap-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded bg-[var(--brand-primary)] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[var(--brand-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-primary)]"
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>{isPlaying ? "Pausar (Espaço)" : "Reproduzir (Espaço)"}</span>
              </button>

              <fieldset className="flex items-center gap-1 border-0 p-0" aria-label="Velocidade">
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

              <span
                ref={timeLabelRef}
                className="ml-auto font-mono text-xs text-[var(--text-muted)]"
              >
                0.00s / {duration.toFixed(2)}s
              </span>
            </div>

            <label className="flex flex-col gap-1 text-xs text-[var(--text-secondary)]">
              <span>Linha do tempo (arraste com o player pausado para inspecionar a trilha)</span>
              <input
                ref={scrubberRef}
                type="range"
                min={0}
                max={duration}
                step={0.01}
                defaultValue={0}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setIsPlaying(false);
                  timeRef.current = val;
                  if (timeLabelRef.current) {
                    timeLabelRef.current.textContent = `${val.toFixed(2)}s / ${duration.toFixed(2)}s`;
                  }
                }}
                className="w-full accent-[var(--brand-primary)]"
              />
            </label>

            <div className="flex flex-wrap items-center gap-4 border-t border-[var(--border-default)] pt-3 text-xs">
              <label className="flex cursor-pointer items-center gap-2 text-[var(--text-primary)]">
                <input
                  type="checkbox"
                  checked={loopAB}
                  onChange={(e) => setLoopAB(e.target.checked)}
                  className="accent-[var(--brand-primary)]"
                />
                <span>Loop A–B</span>
              </label>

              {loopAB ? (
                <div className="flex flex-wrap items-center gap-3 text-[var(--text-secondary)]">
                  <label className="flex items-center gap-1.5 font-mono">
                    <span>A: {loopStart.toFixed(2)}s</span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0.1, loopEnd - 0.1)}
                      step={0.02}
                      value={loopStart}
                      onChange={(e) => setLoopStart(Number(e.target.value))}
                      className="w-24 accent-[var(--brand-primary)]"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 font-mono">
                    <span>B: {loopEnd.toFixed(2)}s</span>
                    <input
                      type="range"
                      min={Math.min(duration, loopStart + 0.1)}
                      max={duration}
                      step={0.02}
                      value={loopEnd}
                      onChange={(e) => setLoopEnd(Number(e.target.value))}
                      className="w-24 accent-[var(--brand-primary)]"
                    />
                  </label>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {/* Right column: Secondary simultaneous <View> + Controls */}
        <aside className="flex flex-col gap-4 lg:col-span-4">
          <AvatarViewport
            signId={signId}
            timeRef={timeRef}
            cameraPreset={mirrored ? "firstPersonLeft" : "firstPersonRight"}
            mirrored={mirrored}
            highlightHands={false}
            showTrail={showTrail}
            className="h-56 w-full"
            label="Visão em 1ª Pessoa"
          />

          <div className="flex flex-col gap-3 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Câmera (teclas 1–6)
            </h2>
            <div className="grid grid-cols-2 gap-1.5">
              {PRESET_KEYS.map((key, idx) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCameraPreset(key)}
                  aria-pressed={cameraPreset === key}
                  className={`rounded border px-2.5 py-1.5 text-left text-xs font-medium transition ${
                    cameraPreset === key
                      ? "border-[var(--brand-primary)] bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]"
                      : "border-[var(--border-default)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <span className="mr-1.5 font-mono text-[var(--text-muted)]">{idx + 1}</span>
                  {CAMERA_PRESETS[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2.5 rounded-md border border-[var(--border-default)] bg-[var(--bg-surface)] p-4">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Opções de Visualização
            </h2>
            <label className="flex cursor-pointer items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Modo Canhoto [M]</span>
              <input
                type="checkbox"
                checked={mirrored}
                onChange={(e) => setMirrored(e.target.checked)}
                className="accent-[var(--brand-primary)]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Trilha de Movimento [T]</span>
              <input
                type="checkbox"
                checked={showTrail}
                onChange={(e) => setShowTrail(e.target.checked)}
                className="accent-[var(--brand-primary)]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between text-xs text-[var(--text-secondary)]">
              <span>Destacar Mãos</span>
              <input
                type="checkbox"
                checked={highlightHands}
                onChange={(e) => setHighlightHands(e.target.checked)}
                className="accent-[var(--brand-primary)]"
              />
            </label>
            <div className="mt-1 rounded-md border border-[var(--border-default)] bg-[var(--bg-subtle)] p-2.5 text-xs text-[var(--text-secondary)]">
              <p className="font-medium text-[var(--text-primary)]">{sign.labelPt}</p>
              <p className="mt-1">Ponto de Articulação: {sign.locationLabel}</p>
              <p>Configuração de Mão: {sign.handshapeLabel}</p>
            </div>
          </div>
        </aside>
      </section>
    </main>
  );
}

"use client";

import {
  CAMERA_PRESETS,
  type CameraPresetKey,
  DEMO_SIGNS,
  type DemoSignId,
  PLAYBACK_SPEEDS,
  type PlaybackSpeed,
} from "@libras/avatar-engine";
import Link from "next/link";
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
    <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="text-xs font-medium text-blue-700 underline-offset-4 hover:underline"
            >
              ← Início
            </Link>
            <span className="text-slate-400">/</span>
            <span className="text-xs font-medium text-slate-500">Sprint 1 — Player 3D</span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Player 3D Base — Teste Local
          </h1>
          <p className="text-sm text-slate-600">
            Contexto WebGL único (<code>&lt;GlobalCanvas&gt;</code> + <code>&lt;View&gt;</code>),
            2-Bone Analytical IK, câmera 1ª pessoa (<code>head.visible = false</code>), modo canhoto
            (<code>scale.x = -1</code>) e trilha determinística <code>Line2</code>.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {SIGN_KEYS.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setSignId(id)}
              aria-pressed={signId === id}
              className={`rounded-lg border px-3 py-1.5 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${
                signId === id
                  ? "border-blue-700 bg-blue-50 text-blue-900"
                  : "border-slate-300 bg-white text-slate-700 hover:border-slate-400 hover:bg-slate-50"
              }`}
            >
              {DEMO_SIGNS[id].gloss}
            </button>
          ))}
        </div>
      </header>

      {/* Dual <View> layout sharing ONE single WebGL context */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-8">
          <AvatarViewport
            signId={signId}
            timeRef={timeRef}
            cameraPreset={cameraPreset}
            mirrored={mirrored}
            highlightHands={highlightHands}
            showTrail={showTrail}
            className="h-[460px] w-full sm:h-[520px]"
            label={`Principal · ${CAMERA_PRESETS[cameraPreset].label}${mirrored ? " · Canhoto" : ""}`}
          />

          {/* Playback & Scrubber Bar */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                {isPlaying ? "Pausar (Espaço)" : "Reproduzir (Espaço)"}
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

              <span ref={timeLabelRef} className="ml-auto font-mono text-xs text-slate-600">
                0.00s / {duration.toFixed(2)}s
              </span>
            </div>

            <label className="flex flex-col gap-1 text-xs text-slate-600">
              <span>Linha do tempo (arraste com o player pausado para testar a trilha Line2)</span>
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
                className="w-full accent-blue-700"
              />
            </label>

            <div className="flex flex-wrap items-center gap-4 border-t border-slate-200 pt-3 text-xs">
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={loopAB}
                  onChange={(e) => setLoopAB(e.target.checked)}
                  className="accent-blue-700"
                />
                <span>Loop A–B</span>
              </label>

              {loopAB ? (
                <div className="flex flex-wrap items-center gap-3 text-slate-600">
                  <label className="flex items-center gap-1.5">
                    <span>A: {loopStart.toFixed(2)}s</span>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0.1, loopEnd - 0.1)}
                      step={0.02}
                      value={loopStart}
                      onChange={(e) => setLoopStart(Number(e.target.value))}
                      className="w-24 accent-blue-700"
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span>B: {loopEnd.toFixed(2)}s</span>
                    <input
                      type="range"
                      min={Math.min(duration, loopStart + 0.1)}
                      max={duration}
                      step={0.02}
                      value={loopEnd}
                      onChange={(e) => setLoopEnd(Number(e.target.value))}
                      className="w-24 accent-blue-700"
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
            className="h-60 w-full"
            label="2º View (1ª Pessoa · mesmo WebGL)"
          />

          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900">Câmera (teclas 1–6)</h2>
            <div className="grid grid-cols-2 gap-2">
              {PRESET_KEYS.map((key, idx) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCameraPreset(key)}
                  aria-pressed={cameraPreset === key}
                  className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition ${
                    cameraPreset === key
                      ? "border-blue-700 bg-blue-50 text-blue-900"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                  }`}
                >
                  <span className="mr-1.5 font-mono text-slate-400">{idx + 1}</span>
                  {CAMERA_PRESETS[key].label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <h2 className="text-sm font-semibold text-slate-900">Recursos do Motor 3D</h2>
            <label className="flex cursor-pointer items-center justify-between text-xs text-slate-700">
              <span>Modo Canhoto (scale.x = -1) [M]</span>
              <input
                type="checkbox"
                checked={mirrored}
                onChange={(e) => setMirrored(e.target.checked)}
                className="accent-blue-700"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between text-xs text-slate-700">
              <span>Trilha de Movimento Line2 [T]</span>
              <input
                type="checkbox"
                checked={showTrail}
                onChange={(e) => setShowTrail(e.target.checked)}
                className="accent-blue-700"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between text-xs text-slate-700">
              <span>Destacar Mãos (material isolado)</span>
              <input
                type="checkbox"
                checked={highlightHands}
                onChange={(e) => setHighlightHands(e.target.checked)}
                className="accent-blue-700"
              />
            </label>
            <div className="mt-1 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-600">
              <p className="font-medium text-slate-900">{sign.labelPt}</p>
              <p className="mt-1">PA: {sign.locationLabel}</p>
              <p>CM: {sign.handshapeLabel}</p>
            </div>
          </div>
        </aside>
      </section>
    </main>
  );
}

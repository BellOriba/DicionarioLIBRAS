"use client";

import { View } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { type ReactNode, type RefObject, useRef } from "react";

interface GlobalCanvasProviderProps {
  children: ReactNode;
}

/**
 * Single global WebGL <Canvas> mounted once in the root layout.
 * Uses explicit `eventSource` so OrbitControls and pointer events work
 * cleanly inside every `<View track={ref}>` across the page.
 */
export function GlobalCanvasProvider({ children }: GlobalCanvasProviderProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={containerRef} className="relative min-h-screen w-full">
      {children}
      <Canvas
        className="pointer-events-none fixed inset-0 z-10"
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          width: "100vw",
          height: "100vh",
          pointerEvents: "none",
        }}
        dpr={[1, 2]}
        shadows
        eventSource={containerRef as RefObject<HTMLElement>}
        eventPrefix="client"
        gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      >
        <View.Port />
      </Canvas>
    </div>
  );
}

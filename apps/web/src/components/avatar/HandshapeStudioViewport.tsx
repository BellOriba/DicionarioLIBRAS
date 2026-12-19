"use client";

import type { HandPoseMap } from "@libras/avatar-engine";
import { OrbitControls, PerspectiveCamera, View } from "@react-three/drei";
import * as THREE from "three";
import { ArticulatedClayHand } from "./ArticulatedClayHand";

export interface HandshapeStudioViewportProps {
  pose: HandPoseMap;
  mirrored?: boolean;
  label?: string;
  className?: string;
}

/**
 * 360-degree rotatable 3D clay hand studio rendered inside the shared
 * <GlobalCanvas> via Drei <View>.
 */
export function HandshapeStudioViewport({
  pose,
  mirrored = false,
  label,
  className = "",
}: HandshapeStudioViewportProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-md border border-[var(--border-strong)] bg-[var(--bg-video-stage)] ${className}`}
    >
      {label ? (
        <span className="pointer-events-none absolute top-3 left-3 z-20 rounded-sm border border-white/15 bg-[#1a1d1b]/85 px-2.5 py-1 font-mono text-[11px] font-medium text-[#f7f4ee] backdrop-blur-xs">
          {label}
        </span>
      ) : null}

      <View className="h-full w-full">
        <color attach="background" args={["#1A1D1B"]} />
        <PerspectiveCamera makeDefault fov={34} near={0.02} far={20} position={[0, 0.04, 0.42]} />

        <ambientLight intensity={0.58} />
        <directionalLight position={[1.5, 2.2, 2.0]} intensity={1.3} color="#fffbf5" castShadow />
        <directionalLight position={[-1.5, 1.2, 1.2]} intensity={0.6} color="#e2ece9" />
        <directionalLight position={[0, 1.6, -2.0]} intensity={1.0} color="#cbd5e1" />

        <ArticulatedClayHand pose={pose} mirrored={mirrored} />

        <OrbitControls
          enableDamping
          dampingFactor={0.08}
          minDistance={0.22}
          maxDistance={0.75}
          target={new THREE.Vector3(0, 0.03, 0)}
        />
      </View>
    </div>
  );
}

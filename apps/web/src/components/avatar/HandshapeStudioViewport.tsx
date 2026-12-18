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
      className={`relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-xs ${className}`}
    >
      {label ? (
        <span className="pointer-events-none absolute top-3 left-3 z-20 rounded-md border border-slate-200 bg-white/90 px-2.5 py-1 text-xs font-medium text-slate-700 shadow-xs backdrop-blur-xs">
          {label}
        </span>
      ) : null}

      <View className="h-full w-full">
        <color attach="background" args={["#eef2f6"]} />
        <PerspectiveCamera makeDefault fov={34} near={0.02} far={20} position={[0, 0.04, 0.42]} />

        <ambientLight intensity={0.7} />
        <directionalLight position={[1.5, 2.2, 2.0]} intensity={1.15} castShadow />
        <directionalLight position={[-1.5, 1.2, 1.2]} intensity={0.5} color="#f8fafc" />
        <directionalLight position={[0, 1.6, -2.0]} intensity={0.8} color="#e2e8f0" />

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

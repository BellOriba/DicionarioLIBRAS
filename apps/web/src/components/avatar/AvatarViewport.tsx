"use client";

import {
  type ArkitBlendshapeWeights,
  CAMERA_PRESETS,
  type CameraPresetKey,
  DEMO_SIGNS,
  type DemoSignId,
  type DemoSignPose,
  type HandPoseMap,
} from "@libras/avatar-engine";
import { Grid, OrbitControls, PerspectiveCamera, View } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { type ComponentRef, type RefObject, Suspense, useEffect, useRef } from "react";
import * as THREE from "three";
import { ClayAvatarModel } from "./ClayAvatarModel";
import { ProceduralClayAvatar } from "./ProceduralClayAvatar";
import { preloadClayAvatar } from "./useClayAvatar";

const DEFAULT_AVATAR_URL = "/avatar/avatar_clay_v1.glb";
preloadClayAvatar(DEFAULT_AVATAR_URL);

type OrbitControlsHandle = ComponentRef<typeof OrbitControls>;

interface CameraRigProps {
  preset: CameraPresetKey;
  mirrored: boolean;
  controlsRef: RefObject<OrbitControlsHandle | null>;
}

function CameraRig({ preset, mirrored, controlsRef }: CameraRigProps) {
  const { camera } = useThree();

  useEffect(() => {
    const effectivePreset: CameraPresetKey =
      preset === "firstPersonRight" && mirrored
        ? "firstPersonLeft"
        : preset === "firstPersonLeft" && mirrored
          ? "firstPersonRight"
          : preset;

    const cfg = CAMERA_PRESETS[effectivePreset];
    camera.position.set(cfg.position[0], cfg.position[1], cfg.position[2]);
    camera.lookAt(cfg.target[0], cfg.target[1], cfg.target[2]);

    if (controlsRef.current) {
      controlsRef.current.target.set(cfg.target[0], cfg.target[1], cfg.target[2]);
      controlsRef.current.update();
    }
  }, [preset, mirrored, camera, controlsRef]);

  return null;
}

export interface AvatarViewportProps {
  signId: DemoSignId;
  customSampler?: ((timeSec: number) => DemoSignPose) | undefined;
  handPose?: HandPoseMap | undefined;
  blendshapes?: ArkitBlendshapeWeights | undefined;
  useGlbAvatar?: boolean;
  timeRef: RefObject<number>;
  cameraPreset: CameraPresetKey;
  mirrored: boolean;
  highlightHands: boolean;
  showTrail: boolean;
  interactive?: boolean;
  className?: string;
  label?: string;
}

/**
 * Isolated 3D viewport rendered inside the shared <GlobalCanvas> via Drei <View>
 * (Scissor Test). Multiple instances on the same page share a single WebGL context.
 */
export function AvatarViewport({
  signId,
  customSampler,
  handPose,
  blendshapes,
  useGlbAvatar = true,
  timeRef,
  cameraPreset,
  mirrored,
  highlightHands,
  showTrail,
  interactive = true,
  className = "",
  label,
}: AvatarViewportProps) {
  const controlsRef = useRef<OrbitControlsHandle | null>(null);
  const hideHead = CAMERA_PRESETS[cameraPreset].hideHead;
  const activeSampler = customSampler ?? DEMO_SIGNS[signId].samplePose;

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
        <PerspectiveCamera makeDefault fov={38} near={0.05} far={40} position={[0, 1.44, 1.75]} />
        <CameraRig preset={cameraPreset} mirrored={mirrored} controlsRef={controlsRef} />

        {/* 3-point clay studio lighting for crisp silhouette contrast on dark stage (#1A1D1B) */}
        <ambientLight intensity={0.55} />
        <directionalLight position={[2.2, 3.2, 2.5]} intensity={1.3} color="#fffbf5" castShadow />
        <directionalLight position={[-2.0, 2.0, 1.5]} intensity={0.6} color="#e2ece9" />
        <directionalLight position={[0, 2.4, -2.5]} intensity={1.0} color="#cbd5e1" />

        {useGlbAvatar ? (
          <Suspense
            fallback={
              <ProceduralClayAvatar
                signId={signId}
                customSampler={customSampler}
                timeRef={timeRef}
                hideHead={hideHead}
                mirrored={mirrored}
                highlightHands={highlightHands}
                showTrail={showTrail}
              />
            }
          >
            <ClayAvatarModel
              modelUrl={DEFAULT_AVATAR_URL}
              poseSampler={activeSampler}
              timeRef={timeRef}
              handPose={handPose}
              blendshapes={blendshapes}
              hideHead={hideHead}
              mirrored={mirrored}
              highlightHands={highlightHands}
              showTrail={showTrail}
            />
          </Suspense>
        ) : (
          <ProceduralClayAvatar
            signId={signId}
            customSampler={customSampler}
            timeRef={timeRef}
            hideHead={hideHead}
            mirrored={mirrored}
            highlightHands={highlightHands}
            showTrail={showTrail}
          />
        )}

        <Grid
          position={[0, 0.85, 0]}
          args={[6, 6]}
          cellSize={0.25}
          cellThickness={0.5}
          cellColor="#2c312e"
          sectionSize={1}
          sectionThickness={1}
          sectionColor="#414843"
          fadeDistance={5}
          infiniteGrid={false}
        />

        <OrbitControls
          ref={controlsRef}
          enabled={interactive}
          enableDamping
          dampingFactor={0.08}
          minDistance={0.45}
          maxDistance={3.2}
          minPolarAngle={0.2}
          maxPolarAngle={Math.PI * 0.85}
          target={new THREE.Vector3(0, 1.36, 0.08)}
        />
      </View>
    </div>
  );
}

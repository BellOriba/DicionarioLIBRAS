"use client";

import {
  type ArkitBlendshapeWeights,
  CLAY_MATERIAL_DEFAULTS,
  type HandPoseMap,
  applyArkitBlendshapes,
  applyHandPose,
  updateLowerArmTwistBone,
} from "@libras/avatar-engine";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useClayAvatar } from "./useClayAvatar";

export interface ClayAvatarModelProps {
  modelUrl: string;
  hideHead?: boolean;
  mirrored?: boolean;
  highlightHands?: boolean;
  handPose?: HandPoseMap;
  blendshapes?: ArkitBlendshapeWeights;
  clipIndex?: number;
  timeSec?: number;
  isPlaying?: boolean;
  playbackSpeed?: number;
  /** Optional FPS throttle applied ONLY to `mixer.update(delta)`, never skipping `gl.render`. */
  throttleFps?: number;
}

function setMeshColor(mesh: THREE.Mesh | undefined, hex: string): void {
  if (!mesh) {
    return;
  }
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  for (const mat of mats) {
    if (mat instanceof THREE.MeshStandardMaterial) {
      mat.color.set(hex);
    }
  }
}

/**
 * Runtime renderer for a real `avatar_clay_v1.glb` model following the
 * DicionarioLIBRAS VRM 1.0 + ARKit 52 rig contract.
 */
export function ClayAvatarModel({
  modelUrl,
  hideHead = false,
  mirrored = false,
  highlightHands = false,
  handPose,
  blendshapes,
  clipIndex,
  timeSec,
  isPlaying = true,
  playbackSpeed = 1,
  throttleFps,
}: ClayAvatarModelProps) {
  const { scene, mixer, animations, boneIndex, submeshes } = useClayAvatar(modelUrl);
  const accumDeltaRef = useRef(0);

  // Toggle 1st-person head visibility cleanly (zero opacity depth-sorting artifacts)
  useEffect(() => {
    if (submeshes.head) {
      submeshes.head.visible = !hideHead;
    }
  }, [submeshes.head, hideHead]);

  // Per-instance hand highlight (safe because materials are cloned per instance)
  useEffect(() => {
    const color = highlightHands
      ? CLAY_MATERIAL_DEFAULTS.highlightColor
      : CLAY_MATERIAL_DEFAULTS.color;
    setMeshColor(submeshes.leftHand, color);
    setMeshColor(submeshes.rightHand, color);
  }, [submeshes.leftHand, submeshes.rightHand, highlightHands]);

  // Play selected embedded animation clip when present
  useEffect(() => {
    mixer.stopAllAction();
    if (clipIndex === undefined) {
      return;
    }
    const clip = animations[clipIndex];
    if (!clip) {
      return;
    }
    const action = mixer.clipAction(clip);
    action.reset().play();
    return () => {
      action.stop();
    };
  }, [mixer, animations, clipIndex]);

  // Apply explicit scrub time when controlled externally
  useEffect(() => {
    if (timeSec !== undefined) {
      mixer.setTime(timeSec);
    }
  }, [mixer, timeSec]);

  useFrame((_state, delta) => {
    if (timeSec === undefined && isPlaying) {
      if (throttleFps && throttleFps > 0) {
        accumDeltaRef.current += delta;
        const step = 1 / throttleFps;
        if (accumDeltaRef.current >= step) {
          mixer.update(accumDeltaRef.current * playbackSpeed);
          accumDeltaRef.current = 0;
        }
      } else {
        mixer.update(delta * playbackSpeed);
      }
    }

    if (handPose) {
      applyHandPose(boneIndex, handPose, 1);
    }

    if (blendshapes) {
      applyArkitBlendshapes(submeshes.head, blendshapes);
    }

    // Drive forearm twist bones after AnimationMixer / IK to avoid candy-wrapper artifacts
    updateLowerArmTwistBone(boneIndex, "left", 0.5);
    updateLowerArmTwistBone(boneIndex, "right", 0.5);
  });

  return (
    <group name="clay_avatar_root" scale={[mirrored ? -1 : 1, 1, 1]}>
      <primitive object={scene} />
    </group>
  );
}

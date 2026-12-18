"use client";

import {
  type AvatarSubmeshName,
  type RigValidationReport,
  buildBoneIndex,
  cloneAvatarHierarchy,
  disposeAvatarHierarchy,
  validateAvatarRig,
} from "@libras/avatar-engine";
import { useGLTF } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

export interface ClayAvatarInstance {
  scene: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  animations: THREE.AnimationClip[];
  boneIndex: Map<string, THREE.Bone>;
  submeshes: Partial<Record<AvatarSubmeshName, THREE.Mesh>>;
  validation: RigValidationReport;
}

/**
 * Loads a pure glTF 2.0 (`.glb`) clay avatar from the shared Drei cache,
 * clones its skeleton and materials per instance, and disposes both GPU
 * materials and AnimationMixer caches cleanly on unmount.
 */
export function useClayAvatar(url: string): ClayAvatarInstance {
  const gltf = useGLTF(url);

  const instance = useMemo<ClayAvatarInstance>(() => {
    const clonedScene = cloneAvatarHierarchy(gltf.scene);
    const mixer = new THREE.AnimationMixer(clonedScene);
    const boneIndex = buildBoneIndex(clonedScene);

    const submeshes: Partial<Record<AvatarSubmeshName, THREE.Mesh>> = {};
    clonedScene.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        if (node.morphTargetInfluences) {
          node.morphTargetInfluences.fill(0);
        }
        const canonical = node.name.startsWith("mesh_") ? node.name.slice(5) : node.name;
        if (
          canonical === "head" ||
          canonical === "torso" ||
          canonical === "leftHand" ||
          canonical === "rightHand"
        ) {
          submeshes[canonical] = node;
        }
      }
    });

    const validation = validateAvatarRig(clonedScene);

    return {
      scene: clonedScene,
      mixer,
      animations: gltf.animations,
      boneIndex,
      submeshes,
      validation,
    };
  }, [gltf]);

  useEffect(() => {
    return () => {
      instance.mixer.stopAllAction();
      instance.mixer.uncacheRoot(instance.scene);
      disposeAvatarHierarchy(instance.scene);
    };
  }, [instance]);

  return instance;
}

export function preloadClayAvatar(url: string): void {
  useGLTF.preload(url);
}

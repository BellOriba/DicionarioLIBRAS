import * as THREE from "three";
import { clone as cloneSkeleton } from "three/examples/jsm/utils/SkeletonUtils.js";
import { CLAY_MATERIAL_DEFAULTS } from "./types";

export interface ClayMaterialOptions {
  color?: string;
  roughness?: number;
  metalness?: number;
  highlighted?: boolean;
  highlightColor?: string;
}

/**
 * Creates the untextured gray clay material with a soft Fresnel-inspired
 * emissive rim so fingers remain legible in front of the torso.
 */
export function createClayMaterial(options: ClayMaterialOptions = {}): THREE.MeshStandardMaterial {
  const {
    color = CLAY_MATERIAL_DEFAULTS.color,
    roughness = CLAY_MATERIAL_DEFAULTS.roughness,
    metalness = CLAY_MATERIAL_DEFAULTS.metalness,
    highlighted = false,
    highlightColor = CLAY_MATERIAL_DEFAULTS.highlightColor,
  } = options;

  const material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(highlighted ? highlightColor : color),
    roughness,
    metalness,
    emissive: new THREE.Color(highlighted ? "#1e3a8a" : "#334155"),
    emissiveIntensity: highlighted ? 0.16 : 0.03,
  });

  return material;
}

/**
 * Clones a loaded glTF avatar hierarchy using SkeletonUtils.clone and
 * clones every mesh material per instance so transparency/highlights never
 * bleed across multiple <View> instances on the shared <GlobalCanvas>.
 */
export function cloneAvatarHierarchy(source: THREE.Object3D): THREE.Object3D {
  const cloned = cloneSkeleton(source);

  cloned.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      if (Array.isArray(node.material)) {
        node.material = node.material.map((mat) => mat.clone());
      } else if (node.material) {
        node.material = node.material.clone();
      }
    }
  });

  return cloned;
}

/**
 * Disposes per-instance cloned materials cleanly on unmount.
 */
export function disposeAvatarHierarchy(root: THREE.Object3D): void {
  root.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      if (Array.isArray(node.material)) {
        for (const mat of node.material) {
          mat.dispose();
        }
      } else if (node.material) {
        node.material.dispose();
      }
    }
  });
}

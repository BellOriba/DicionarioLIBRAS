import * as THREE from "three";
import { REQUIRED_AVATAR_SUBMESHES, REQUIRED_THUMB_BONES } from "./types";

export const REQUIRED_CORE_BONES = [
  "hips",
  "spine",
  "chest",
  "upperChest",
  "neck",
  "head",
  "leftEye",
  "rightEye",
  "leftShoulder",
  "leftUpperArm",
  "leftLowerArm",
  "leftLowerArmTwist",
  "leftHand",
  "rightShoulder",
  "rightUpperArm",
  "rightLowerArm",
  "rightLowerArmTwist",
  "rightHand",
] as const;

export const REQUIRED_FINGER_BONES = [
  ...REQUIRED_THUMB_BONES,
  "leftIndexProximal",
  "leftIndexIntermediate",
  "leftIndexDistal",
  "leftMiddleProximal",
  "leftMiddleIntermediate",
  "leftMiddleDistal",
  "leftRingProximal",
  "leftRingIntermediate",
  "leftRingDistal",
  "leftLittleProximal",
  "leftLittleIntermediate",
  "leftLittleDistal",
  "rightIndexProximal",
  "rightIndexIntermediate",
  "rightIndexDistal",
  "rightMiddleProximal",
  "rightMiddleIntermediate",
  "rightMiddleDistal",
  "rightRingProximal",
  "rightRingIntermediate",
  "rightRingDistal",
  "rightLittleProximal",
  "rightLittleIntermediate",
  "rightLittleDistal",
] as const;

/**
 * Forbidden bone names that violate the VRM 1.0 thumb convention
 * (VRM 1.0 uses ThumbMetacarpal / ThumbProximal / ThumbDistal, never ThumbIntermediate).
 */
export const FORBIDDEN_BONES = ["leftThumbIntermediate", "rightThumbIntermediate"] as const;

export const ARKIT_52_BLENDSHAPES = [
  "browDownLeft",
  "browDownRight",
  "browInnerUp",
  "browOuterUpLeft",
  "browOuterUpRight",
  "cheekPuff",
  "cheekSquintLeft",
  "cheekSquintRight",
  "eyeBlinkLeft",
  "eyeBlinkRight",
  "eyeLookDownLeft",
  "eyeLookDownRight",
  "eyeLookInLeft",
  "eyeLookInRight",
  "eyeLookOutLeft",
  "eyeLookOutRight",
  "eyeLookUpLeft",
  "eyeLookUpRight",
  "eyeSquintLeft",
  "eyeSquintRight",
  "eyeWideLeft",
  "eyeWideRight",
  "jawForward",
  "jawLeft",
  "jawOpen",
  "jawRight",
  "mouthClose",
  "mouthDimpleLeft",
  "mouthDimpleRight",
  "mouthFrownLeft",
  "mouthFrownRight",
  "mouthFunnel",
  "mouthLeft",
  "mouthLowerDownLeft",
  "mouthLowerDownRight",
  "mouthPressLeft",
  "mouthPressRight",
  "mouthPucker",
  "mouthRight",
  "mouthRollLower",
  "mouthRollUpper",
  "mouthShrugLower",
  "mouthShrugUpper",
  "mouthSmileLeft",
  "mouthSmileRight",
  "mouthStretchLeft",
  "mouthStretchRight",
  "mouthUpperUpLeft",
  "mouthUpperUpRight",
  "noseSneerLeft",
  "noseSneerRight",
  "tongueOut",
] as const;

export type ArkitBlendshapeName = (typeof ARKIT_52_BLENDSHAPES)[number];

export const RECOMMENDED_ANATOMICAL_ANCHORS = [
  "anchor_forehead",
  "anchor_chin",
  "anchor_nose",
  "anchor_mouth",
  "anchor_cheek_l",
  "anchor_cheek_r",
  "anchor_ear_l",
  "anchor_ear_r",
  "anchor_neck",
  "anchor_chest",
  "anchor_shoulder_l",
  "anchor_shoulder_r",
  "anchor_waist",
  "anchor_non_dom_hand",
  "anchor_non_dom_forearm",
] as const;

export interface RigValidationReport {
  valid: boolean;
  triangleCount: number;
  missingSubmeshes: string[];
  missingCoreBones: string[];
  missingFingerBones: string[];
  forbiddenBonesFound: string[];
  missingBlendshapes: string[];
  missingAnchors: string[];
  warnings: string[];
}

const MIN_RECOMMENDED_TRIANGLES = 5_000;
const MAX_RECOMMENDED_TRIANGLES = 30_000;

/**
 * Validates any loaded glTF/Three.js avatar hierarchy against the
 * DicionarioLIBRAS rig contract (`docs/mvp-architecture.md` §5.1).
 */
export function validateAvatarRig(root: THREE.Object3D): RigValidationReport {
  const nodeNames = new Set<string>();
  const boneNames = new Set<string>();
  const submeshNames = new Set<string>();
  const blendshapeNames = new Set<string>();
  let triangleCount = 0;

  root.traverse((node) => {
    if (node.name) {
      nodeNames.add(node.name);
    }

    if (node instanceof THREE.Bone) {
      boneNames.add(node.name);
    }

    if (node instanceof THREE.Mesh) {
      if (node.name) {
        submeshNames.add(node.name);
        if (node.name.startsWith("mesh_")) {
          submeshNames.add(node.name.slice(5));
        }
      }

      const geometry = node.geometry;
      if (geometry instanceof THREE.BufferGeometry) {
        if (geometry.index) {
          triangleCount += Math.floor(geometry.index.count / 3);
        } else {
          const pos = geometry.getAttribute("position");
          if (pos) {
            triangleCount += Math.floor(pos.count / 3);
          }
        }
      }

      if (node.morphTargetDictionary) {
        for (const morphName of Object.keys(node.morphTargetDictionary)) {
          blendshapeNames.add(morphName);
        }
      }
    }
  });

  const missingSubmeshes = REQUIRED_AVATAR_SUBMESHES.filter((name) => !submeshNames.has(name));
  const missingCoreBones = REQUIRED_CORE_BONES.filter((name) => !boneNames.has(name));
  const missingFingerBones = REQUIRED_FINGER_BONES.filter((name) => !boneNames.has(name));
  const forbiddenBonesFound = FORBIDDEN_BONES.filter((name) => boneNames.has(name));
  const missingBlendshapes = ARKIT_52_BLENDSHAPES.filter((name) => !blendshapeNames.has(name));
  const missingAnchors = RECOMMENDED_ANATOMICAL_ANCHORS.filter((name) => !nodeNames.has(name));

  const warnings: string[] = [];
  if (triangleCount > MAX_RECOMMENDED_TRIANGLES) {
    warnings.push(
      `Triangle count (${triangleCount}) exceeds recommended mobile WebGL budget (${MAX_RECOMMENDED_TRIANGLES}).`,
    );
  } else if (triangleCount > 0 && triangleCount < MIN_RECOMMENDED_TRIANGLES) {
    warnings.push(
      `Triangle count (${triangleCount}) is below recommended detail floor (${MIN_RECOMMENDED_TRIANGLES}); verify hand/face silhouette quality.`,
    );
  }
  if (missingAnchors.length > 0) {
    warnings.push(`Missing ${missingAnchors.length} recommended anatomical anchor socket(s).`);
  }

  const valid =
    missingSubmeshes.length === 0 &&
    missingCoreBones.length === 0 &&
    missingFingerBones.length === 0 &&
    forbiddenBonesFound.length === 0 &&
    missingBlendshapes.length === 0;

  return {
    valid,
    triangleCount,
    missingSubmeshes,
    missingCoreBones,
    missingFingerBones,
    forbiddenBonesFound,
    missingBlendshapes,
    missingAnchors,
    warnings,
  };
}

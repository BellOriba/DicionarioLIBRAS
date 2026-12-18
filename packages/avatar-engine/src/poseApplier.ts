import * as THREE from "three";
import { computeLowerArmTwist } from "./ik";
import type { ArkitBlendshapeName } from "./rigContract";

export type QuaternionTuple = readonly [number, number, number, number];

/**
 * Matches `handshapes.pose_json` in PostgreSQL:
 * maps VRM 1.0 finger bone names to local `[x, y, z, w]` quaternions.
 */
export type HandPoseMap = Record<string, QuaternionTuple>;

export type ArkitBlendshapeWeights = Partial<Record<ArkitBlendshapeName, number>>;

const _targetQuat = new THREE.Quaternion();

/**
 * Builds an O(1) lookup index of all THREE.Bone instances in a cloned avatar.
 */
export function buildBoneIndex(root: THREE.Object3D): Map<string, THREE.Bone> {
  const index = new Map<string, THREE.Bone>();
  root.traverse((node) => {
    if (node instanceof THREE.Bone && node.name) {
      index.set(node.name, node);
    }
  });
  return index;
}

/**
 * Applies a `HandPoseMap` onto the indexed skeleton bones.
 * Pass `slerpAlpha < 1` for smooth interpolation between fingerspelling poses.
 */
export function applyHandPose(
  boneIndex: ReadonlyMap<string, THREE.Bone>,
  pose: HandPoseMap,
  slerpAlpha = 1,
): number {
  const alpha = THREE.MathUtils.clamp(slerpAlpha, 0, 1);
  let appliedCount = 0;

  for (const [boneName, quatTuple] of Object.entries(pose)) {
    const bone = boneIndex.get(boneName);
    if (!bone) {
      continue;
    }
    _targetQuat.set(quatTuple[0], quatTuple[1], quatTuple[2], quatTuple[3]).normalize();
    if (alpha >= 1) {
      bone.quaternion.copy(_targetQuat);
    } else {
      bone.quaternion.slerp(_targetQuat, alpha);
    }
    appliedCount += 1;
  }

  return appliedCount;
}

/**
 * Applies ARKit 52 facial expression weights onto any mesh with morph targets
 * (typically the `head` submesh).
 */
export function applyArkitBlendshapes(
  mesh: THREE.Mesh | null | undefined,
  weights: ArkitBlendshapeWeights,
): number {
  if (!mesh?.morphTargetDictionary || !mesh.morphTargetInfluences) {
    return 0;
  }

  let applied = 0;
  for (const [name, value] of Object.entries(weights)) {
    if (value === undefined) {
      continue;
    }
    const idx = mesh.morphTargetDictionary[name];
    if (idx !== undefined) {
      mesh.morphTargetInfluences[idx] = THREE.MathUtils.clamp(value, 0, 1);
      applied += 1;
    }
  }
  return applied;
}

/**
 * Drives `leftLowerArmTwist` / `rightLowerArmTwist` in `useFrame` after
 * `AnimationMixer.update` and 2-Bone IK to prevent forearm candy-wrapper collapse.
 */
export function updateLowerArmTwistBone(
  boneIndex: ReadonlyMap<string, THREE.Bone>,
  side: "left" | "right",
  weight = 0.5,
): boolean {
  const handBone = boneIndex.get(side === "left" ? "leftHand" : "rightHand");
  const twistBone = boneIndex.get(side === "left" ? "leftLowerArmTwist" : "rightLowerArmTwist");
  if (!handBone || !twistBone) {
    return false;
  }

  const twistQuat = computeLowerArmTwist(handBone.quaternion, new THREE.Vector3(0, 1, 0), weight);
  twistBone.quaternion.copy(twistQuat);
  return true;
}

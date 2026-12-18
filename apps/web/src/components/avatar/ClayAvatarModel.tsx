"use client";

import {
  type ArkitBlendshapeWeights,
  CLAY_MATERIAL_DEFAULTS,
  type DemoSignPose,
  type HandPoseMap,
  applyArkitBlendshapes,
  applyHandPose,
  sampleDeterministicTrail,
  solveTwoBoneIK,
  updateLowerArmTwistBone,
} from "@libras/avatar-engine";
import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { type ComponentRef, type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useClayAvatar } from "./useClayAvatar";

export interface ClayAvatarModelProps {
  modelUrl: string;
  hideHead?: boolean;
  mirrored?: boolean;
  highlightHands?: boolean;
  showTrail?: boolean;
  handPose?: HandPoseMap | undefined;
  blendshapes?: ArkitBlendshapeWeights | undefined;
  poseSampler?: ((timeSec: number) => DemoSignPose) | undefined;
  timeRef?: RefObject<number> | undefined;
  clipIndex?: number | undefined;
  timeSec?: number | undefined;
  isPlaying?: boolean;
  playbackSpeed?: number;
  /** Optional FPS throttle applied ONLY to `mixer.update(delta)`, never skipping `gl.render`. */
  throttleFps?: number | undefined;
}

const RIGHT_POLE = new THREE.Vector3(-0.45, 1.12, -0.25);
const LEFT_POLE = new THREE.Vector3(0.45, 1.12, -0.25);
const TRAIL_SAMPLES = 28;

// Reusable scratch objects (zero per-frame GC churn)
const _targetR = new THREE.Vector3();
const _targetL = new THREE.Vector3();
const _dirUpper = new THREE.Vector3();
const _dirLower = new THREE.Vector3();
const _qDeltaUpper = new THREE.Quaternion();
const _qDeltaLower = new THREE.Quaternion();
const _qUpperWorld = new THREE.Quaternion();
const _qParentWorld = new THREE.Quaternion();
const _qParentInv = new THREE.Quaternion();
const _qRestWorldUpper = new THREE.Quaternion();
const _qRestWorldLower = new THREE.Quaternion();
const _worldDir = new THREE.Vector3();

interface ArmBindData {
  shoulderWorld: THREE.Vector3;
  upperLen: number;
  lowerLen: number;
  upperRestDirWorld: THREE.Vector3;
  lowerRestDirWorld: THREE.Vector3;
  upperRestLocalQuat: THREE.Quaternion;
  lowerRestLocalQuat: THREE.Quaternion;
  handRestLocalQuat: THREE.Quaternion;
}

function captureArmBindData(
  boneIndex: Map<string, THREE.Bone>,
  side: "left" | "right",
): ArmBindData | null {
  const upper = boneIndex.get(`${side}UpperArm`);
  const lower = boneIndex.get(`${side}LowerArm`);
  const hand = boneIndex.get(`${side}Hand`);
  if (!upper || !lower || !hand) {
    return null;
  }

  const pShoulder = new THREE.Vector3();
  const pElbow = new THREE.Vector3();
  const pWrist = new THREE.Vector3();
  upper.getWorldPosition(pShoulder);
  lower.getWorldPosition(pElbow);
  hand.getWorldPosition(pWrist);

  const upperVec = new THREE.Vector3().subVectors(pElbow, pShoulder);
  const lowerVec = new THREE.Vector3().subVectors(pWrist, pElbow);

  return {
    shoulderWorld: pShoulder,
    upperLen: Math.max(0.15, upperVec.length()),
    lowerLen: Math.max(0.15, lowerVec.length()),
    upperRestDirWorld: upperVec.clone().normalize(),
    lowerRestDirWorld: lowerVec.clone().normalize(),
    upperRestLocalQuat: upper.quaternion.clone(),
    lowerRestLocalQuat: lower.quaternion.clone(),
    handRestLocalQuat: hand.quaternion.clone(),
  };
}

function applyArmIKToBones(
  upperArm: THREE.Bone | undefined,
  lowerArm: THREE.Bone | undefined,
  bind: ArmBindData | null,
  targetPos: THREE.Vector3,
  polePos: THREE.Vector3,
): void {
  if (!upperArm || !lowerArm || !bind) {
    return;
  }
  const ik = solveTwoBoneIK(bind.shoulderWorld, targetPos, polePos, bind.upperLen, bind.lowerLen);

  // Rotate upperArm in world space from its bind direction to desired elbow direction
  _dirUpper.subVectors(ik.elbowPosition, bind.shoulderWorld).normalize();
  _qDeltaUpper.setFromUnitVectors(bind.upperRestDirWorld, _dirUpper);

  if (upperArm.parent) {
    upperArm.parent.getWorldQuaternion(_qParentWorld);
  } else {
    _qParentWorld.identity();
  }
  _qRestWorldUpper.copy(_qParentWorld).multiply(bind.upperRestLocalQuat);
  _qUpperWorld.copy(_qDeltaUpper).multiply(_qRestWorldUpper);
  _qParentInv.copy(_qParentWorld).invert();
  upperArm.quaternion.copy(_qParentInv).multiply(_qUpperWorld);

  // Rotate lowerArm in world space from its rotated bind direction to desired wrist direction
  _worldDir.copy(bind.lowerRestDirWorld).applyQuaternion(_qDeltaUpper).normalize();
  _dirLower.subVectors(ik.handPosition, ik.elbowPosition).normalize();
  _qDeltaLower.setFromUnitVectors(_worldDir, _dirLower);

  _qRestWorldLower.copy(_qUpperWorld).multiply(bind.lowerRestLocalQuat);
  _qParentInv.copy(_qUpperWorld).invert();
  lowerArm.quaternion.copy(_qParentInv).multiply(_qDeltaLower).multiply(_qRestWorldLower);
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
 * Runtime renderer for `avatar_clay_v1.glb` following the DicionarioLIBRAS
 * VRM 1.0 + ARKit 52 rig contract. Drives 2-Bone Analytical IK, `lowerArmTwist`,
 * 15-bone finger poses (`handshapes.pose_json`), ARKit blendshapes, and
 * deterministic `Line2` motion trails with zero React re-renders per frame.
 */
export function ClayAvatarModel({
  modelUrl,
  hideHead = false,
  mirrored = false,
  highlightHands = false,
  showTrail = false,
  handPose,
  blendshapes,
  poseSampler,
  timeRef,
  clipIndex,
  timeSec,
  isPlaying = true,
  playbackSpeed = 1,
  throttleFps,
}: ClayAvatarModelProps) {
  const { scene, mixer, animations, boneIndex, submeshes } = useClayAvatar(modelUrl);
  const accumDeltaRef = useRef(0);
  const lineRef = useRef<ComponentRef<typeof Line>>(null);
  const trailBufferRef = useRef<number[]>(new Array<number>(TRAIL_SAMPLES * 3).fill(0));

  const armBinds = useMemo(() => {
    scene.updateMatrixWorld(true);
    return {
      right: captureArmBindData(boneIndex, "right"),
      left: captureArmBindData(boneIndex, "left"),
    };
  }, [scene, boneIndex]);

  const initialTrailPoints = useMemo<[number, number, number][]>(() => {
    if (!poseSampler) {
      return [
        [0, 1.3, 0.2],
        [0, 1.3, 0.21],
      ];
    }
    return sampleDeterministicTrail((t) => poseSampler(t).rightHandPos, 0, 0.55, TRAIL_SAMPLES);
  }, [poseSampler]);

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

  useEffect(() => {
    if (timeSec !== undefined) {
      mixer.setTime(timeSec);
    }
  }, [mixer, timeSec]);

  useFrame((_state, delta) => {
    if (clipIndex !== undefined && timeSec === undefined && isPlaying) {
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

    // Drive real rigged .glb arms, head, and deterministic trail from poseSampler
    if (poseSampler && timeRef) {
      const t = timeRef.current;
      const pose = poseSampler(t);

      // Character's anatomical right side is -X in glTF (+Z forward)
      _targetR.set(-pose.rightHandPos[0], pose.rightHandPos[1], pose.rightHandPos[2]);
      _targetL.set(-pose.leftHandPos[0], pose.leftHandPos[1], pose.leftHandPos[2]);

      applyArmIKToBones(
        boneIndex.get("rightUpperArm"),
        boneIndex.get("rightLowerArm"),
        armBinds.right,
        _targetR,
        RIGHT_POLE,
      );
      applyArmIKToBones(
        boneIndex.get("leftUpperArm"),
        boneIndex.get("leftLowerArm"),
        armBinds.left,
        _targetL,
        LEFT_POLE,
      );

      const headBone = boneIndex.get("head");
      if (headBone) {
        headBone.rotation.x = pose.headNodRad;
      }

      if (showTrail && lineRef.current) {
        const points = sampleDeterministicTrail(
          (ts) => {
            const p = poseSampler(ts).rightHandPos;
            return [-p[0], p[1], p[2]];
          },
          t,
          0.55,
          TRAIL_SAMPLES,
        );
        const buf = trailBufferRef.current;
        for (let i = 0; i < points.length; i += 1) {
          const pt = points[i];
          if (pt) {
            buf[i * 3] = pt[0];
            buf[i * 3 + 1] = pt[1];
            buf[i * 3 + 2] = pt[2];
          }
        }
        lineRef.current.geometry.setPositions(buf);
      }
    }

    if (handPose) {
      applyHandPose(boneIndex, handPose, Math.min(1, delta * 14));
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
      <Line
        ref={lineRef}
        visible={showTrail && Boolean(poseSampler)}
        points={initialTrailPoints}
        color="#1d4ed8"
        lineWidth={3}
        transparent
        opacity={0.9}
      />
    </group>
  );
}

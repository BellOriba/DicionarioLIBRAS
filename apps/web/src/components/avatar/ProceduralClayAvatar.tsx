"use client";

import {
  CLAY_MATERIAL_DEFAULTS,
  DEMO_SIGNS,
  type DemoSignId,
  createClayMaterial,
  sampleDeterministicTrail,
  solveTwoBoneIK,
} from "@libras/avatar-engine";
import { Line } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

interface ProceduralClayAvatarProps {
  signId: DemoSignId;
  timeSec: number;
  hideHead: boolean;
  mirrored: boolean;
  highlightHands: boolean;
  showTrail: boolean;
}

interface LimbSegmentProps {
  start: THREE.Vector3;
  end: THREE.Vector3;
  radiusTop: number;
  radiusBottom: number;
  material: THREE.MeshStandardMaterial;
}

function LimbSegment({ start, end, radiusTop, radiusBottom, material }: LimbSegmentProps) {
  const { position, quaternion, length } = useMemo(() => {
    const dir = new THREE.Vector3().subVectors(end, start);
    const len = Math.max(0.01, dir.length());
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      dir.clone().normalize(),
    );
    return { position: mid, quaternion: quat, length: len };
  }, [start, end]);

  return (
    <mesh position={position} quaternion={quaternion} material={material} castShadow receiveShadow>
      <cylinderGeometry args={[radiusTop, radiusBottom, length, 16]} />
    </mesh>
  );
}

interface HandMeshProps {
  name: "leftHand" | "rightHand";
  position: THREE.Vector3;
  rollRad: number;
  side: 1 | -1;
  material: THREE.MeshStandardMaterial;
}

const FINGERS: readonly (readonly [number, number])[] = [
  [-0.024, 0.068],
  [-0.008, 0.078],
  [0.008, 0.072],
  [0.024, 0.056],
];

function HandSubmesh({ name, position, rollRad, side, material }: HandMeshProps) {
  return (
    <group name={name} position={position} rotation={[0.15, 0, rollRad]}>
      {/* Palm */}
      <mesh material={material} castShadow receiveShadow>
        <boxGeometry args={[0.074, 0.082, 0.022]} />
      </mesh>
      {/* 4 articulated fingers (index -> little) */}
      {FINGERS.map(([xOffset, fingerLength]) => (
        <mesh
          key={xOffset}
          position={[xOffset, 0.042 + fingerLength * 0.5, 0]}
          material={material}
          castShadow
        >
          <capsuleGeometry args={[0.0075, fingerLength - 0.012, 6, 10]} />
        </mesh>
      ))}
      {/* Thumb (ThumbMetacarpal / Proximal / Distal silhouette) */}
      <mesh
        position={[-side * 0.046, 0.008, 0.01]}
        rotation={[0, 0, side * 0.65]}
        material={material}
        castShadow
      >
        <capsuleGeometry args={[0.0085, 0.042, 6, 10]} />
      </mesh>
    </group>
  );
}

const RIGHT_SHOULDER = new THREE.Vector3(0.19, 1.44, 0);
const LEFT_SHOULDER = new THREE.Vector3(-0.19, 1.44, 0);
const RIGHT_POLE = new THREE.Vector3(0.45, 1.12, -0.22);
const LEFT_POLE = new THREE.Vector3(-0.45, 1.12, -0.22);
const UPPER_ARM_LEN = 0.28;
const LOWER_ARM_LEN = 0.26;

/**
 * Procedural clay mannequin implementing the exact submesh contract
 * (`head`, `torso`, `leftHand`, `rightHand`), 2-Bone Analytical IK,
 * per-instance cloned materials, mirror mode (`scale.x = -1`), and
 * deterministic `Line2` motion trail.
 */
export function ProceduralClayAvatar({
  signId,
  timeSec,
  hideHead,
  mirrored,
  highlightHands,
  showTrail,
}: ProceduralClayAvatarProps) {
  const sign = DEMO_SIGNS[signId];

  // Per-instance clay materials (disposed cleanly on unmount)
  const bodyMaterial = useMemo(() => createClayMaterial(), []);
  const handMaterial = useMemo(
    () =>
      createClayMaterial({
        highlighted: highlightHands,
        highlightColor: CLAY_MATERIAL_DEFAULTS.highlightColor,
      }),
    [highlightHands],
  );

  useEffect(() => {
    return () => {
      bodyMaterial.dispose();
    };
  }, [bodyMaterial]);

  useEffect(() => {
    return () => {
      handMaterial.dispose();
    };
  }, [handMaterial]);

  const pose = sign.samplePose(timeSec);

  const rightTarget = useMemo(() => new THREE.Vector3(...pose.rightHandPos), [pose.rightHandPos]);
  const leftTarget = useMemo(() => new THREE.Vector3(...pose.leftHandPos), [pose.leftHandPos]);

  const rightIK = useMemo(
    () => solveTwoBoneIK(RIGHT_SHOULDER, rightTarget, RIGHT_POLE, UPPER_ARM_LEN, LOWER_ARM_LEN),
    [rightTarget],
  );
  const leftIK = useMemo(
    () => solveTwoBoneIK(LEFT_SHOULDER, leftTarget, LEFT_POLE, UPPER_ARM_LEN, LOWER_ARM_LEN),
    [leftTarget],
  );

  const trailPoints = useMemo(() => {
    if (!showTrail) {
      return [];
    }
    return sampleDeterministicTrail((t) => sign.samplePose(t).rightHandPos, timeSec, 0.55, 28);
  }, [showTrail, sign, timeSec]);

  return (
    <group name="avatar_root" scale={[mirrored ? -1 : 1, 1, 1]}>
      {/* Torso + Shoulders + Hips submesh */}
      <group name="torso">
        {/* Pelvis / Hips */}
        <mesh position={[0, 0.96, 0]} material={bodyMaterial} castShadow receiveShadow>
          <cylinderGeometry args={[0.145, 0.135, 0.16, 24]} />
        </mesh>
        {/* Waist / Spine */}
        <mesh position={[0, 1.14, 0]} material={bodyMaterial} castShadow receiveShadow>
          <cylinderGeometry args={[0.155, 0.135, 0.24, 24]} />
        </mesh>
        {/* Chest / Upper Torso */}
        <mesh position={[0, 1.35, 0]} material={bodyMaterial} castShadow receiveShadow>
          <capsuleGeometry args={[0.165, 0.16, 12, 24]} />
        </mesh>
        {/* Shoulder Caps */}
        <mesh position={RIGHT_SHOULDER} material={bodyMaterial} castShadow>
          <sphereGeometry args={[0.058, 16, 16]} />
        </mesh>
        <mesh position={LEFT_SHOULDER} material={bodyMaterial} castShadow>
          <sphereGeometry args={[0.058, 16, 16]} />
        </mesh>
        {/* Neck */}
        <mesh position={[0, 1.54, 0]} material={bodyMaterial} castShadow>
          <cylinderGeometry args={[0.05, 0.058, 0.1, 16]} />
        </mesh>

        {/* Right Arm (2-Bone IK) */}
        <LimbSegment
          start={RIGHT_SHOULDER}
          end={rightIK.elbowPosition}
          radiusTop={0.044}
          radiusBottom={0.036}
          material={bodyMaterial}
        />
        <mesh position={rightIK.elbowPosition} material={bodyMaterial} castShadow>
          <sphereGeometry args={[0.038, 14, 14]} />
        </mesh>
        <LimbSegment
          start={rightIK.elbowPosition}
          end={rightIK.handPosition}
          radiusTop={0.034}
          radiusBottom={0.026}
          material={bodyMaterial}
        />

        {/* Left Arm (2-Bone IK) */}
        <LimbSegment
          start={LEFT_SHOULDER}
          end={leftIK.elbowPosition}
          radiusTop={0.044}
          radiusBottom={0.036}
          material={bodyMaterial}
        />
        <mesh position={leftIK.elbowPosition} material={bodyMaterial} castShadow>
          <sphereGeometry args={[0.038, 14, 14]} />
        </mesh>
        <LimbSegment
          start={leftIK.elbowPosition}
          end={leftIK.handPosition}
          radiusTop={0.034}
          radiusBottom={0.026}
          material={bodyMaterial}
        />
      </group>

      {/* Head submesh — hidden cleanly via `visible={!hideHead}` in 1st-person view */}
      <group
        name="head"
        visible={!hideHead}
        position={[0, 1.66, 0]}
        rotation={[pose.headNodRad, 0, 0]}
      >
        <mesh material={bodyMaterial} castShadow receiveShadow>
          <capsuleGeometry args={[0.092, 0.065, 14, 24]} />
        </mesh>
        {/* Subtle facial landmarks for NMF orientation cues */}
        <mesh position={[0, -0.005, 0.092]} material={bodyMaterial}>
          <coneGeometry args={[0.016, 0.036, 10]} />
        </mesh>
        <mesh position={[-0.034, 0.022, 0.084]} material={bodyMaterial}>
          <boxGeometry args={[0.026, 0.007, 0.012]} />
        </mesh>
        <mesh position={[0.034, 0.022, 0.084]} material={bodyMaterial}>
          <boxGeometry args={[0.026, 0.007, 0.012]} />
        </mesh>
      </group>

      {/* Hands submeshes — independently highlightable */}
      <HandSubmesh
        name="rightHand"
        position={rightIK.handPosition}
        rollRad={pose.rightWristRoll}
        side={1}
        material={handMaterial}
      />
      <HandSubmesh
        name="leftHand"
        position={leftIK.handPosition}
        rollRad={0}
        side={-1}
        material={handMaterial}
      />

      {/* Deterministic Line2 Motion Trail (stable on pause, scrub, speed, loop A-B) */}
      {showTrail && trailPoints.length >= 2 ? (
        <Line points={trailPoints} color="#1d4ed8" lineWidth={3} transparent opacity={0.9} />
      ) : null}
    </group>
  );
}

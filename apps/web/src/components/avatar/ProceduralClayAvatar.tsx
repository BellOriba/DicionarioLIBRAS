"use client";

import {
  CLAY_MATERIAL_DEFAULTS,
  DEMO_SIGNS,
  type DemoSignId,
  type DemoSignPose,
  createClayMaterial,
  sampleDeterministicTrail,
  solveTwoBoneIK,
} from "@libras/avatar-engine";
import { Line } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { type ComponentRef, type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

interface ProceduralClayAvatarProps {
  signId: DemoSignId;
  customSampler?: ((timeSec: number) => DemoSignPose) | undefined;
  timeRef: RefObject<number>;
  hideHead: boolean;
  mirrored: boolean;
  highlightHands: boolean;
  showTrail: boolean;
}

const FINGERS: readonly (readonly [number, number])[] = [
  [-0.024, 0.068],
  [-0.008, 0.078],
  [0.008, 0.072],
  [0.024, 0.056],
];

const RIGHT_SHOULDER = new THREE.Vector3(0.19, 1.44, 0);
const LEFT_SHOULDER = new THREE.Vector3(-0.19, 1.44, 0);
const RIGHT_POLE = new THREE.Vector3(0.45, 1.12, -0.22);
const LEFT_POLE = new THREE.Vector3(-0.45, 1.12, -0.22);
const UPPER_ARM_LEN = 0.28;
const LOWER_ARM_LEN = 0.26;
const UP_AXIS = new THREE.Vector3(0, 1, 0);
const TRAIL_SAMPLES = 28;

// Scratch vectors reused inside useFrame (zero per-frame GC allocations)
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _targetR = new THREE.Vector3();
const _targetL = new THREE.Vector3();

function alignLimbMesh(mesh: THREE.Mesh | null, start: THREE.Vector3, end: THREE.Vector3): void {
  if (!mesh) {
    return;
  }
  _dir.subVectors(end, start);
  const len = Math.max(0.01, _dir.length());
  _mid.addVectors(start, end).multiplyScalar(0.5);
  mesh.position.copy(_mid);
  mesh.quaternion.setFromUnitVectors(UP_AXIS, _dir.normalize());
  mesh.scale.set(1, len, 1);
}

interface HandSubmeshProps {
  name: "leftHand" | "rightHand";
  side: 1 | -1;
  material: THREE.MeshStandardMaterial;
  groupRef: RefObject<THREE.Group | null>;
}

function HandSubmesh({ name, side, material, groupRef }: HandSubmeshProps) {
  return (
    <group ref={groupRef} name={name} rotation={[0.15, 0, 0]}>
      <mesh material={material} castShadow receiveShadow>
        <boxGeometry args={[0.074, 0.082, 0.022]} />
      </mesh>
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

/**
 * Procedural clay mannequin updated imperatively inside `useFrame` via `timeRef`
 * (zero React re-renders per frame) so Next.js navigation and UI controls remain
 * 100% responsive even with multiple active `<View>` viewports.
 */
export function ProceduralClayAvatar({
  signId,
  customSampler,
  timeRef,
  hideHead,
  mirrored,
  highlightHands,
  showTrail,
}: ProceduralClayAvatarProps) {
  const samplePose = customSampler ?? DEMO_SIGNS[signId].samplePose;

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

  const headRef = useRef<THREE.Group>(null);
  const rightUpperArmRef = useRef<THREE.Mesh>(null);
  const rightLowerArmRef = useRef<THREE.Mesh>(null);
  const rightElbowRef = useRef<THREE.Mesh>(null);
  const rightHandRef = useRef<THREE.Group>(null);

  const leftUpperArmRef = useRef<THREE.Mesh>(null);
  const leftLowerArmRef = useRef<THREE.Mesh>(null);
  const leftElbowRef = useRef<THREE.Mesh>(null);
  const leftHandRef = useRef<THREE.Group>(null);

  const lineRef = useRef<ComponentRef<typeof Line>>(null);
  const trailBufferRef = useRef<number[]>(new Array<number>(TRAIL_SAMPLES * 3).fill(0));
  const initialTrailPoints = useMemo<[number, number, number][]>(
    () => sampleDeterministicTrail((t) => samplePose(t).rightHandPos, 0, 0.55, TRAIL_SAMPLES),
    [samplePose],
  );

  useFrame(() => {
    const t = timeRef.current;
    const pose = samplePose(t);

    _targetR.set(pose.rightHandPos[0], pose.rightHandPos[1], pose.rightHandPos[2]);
    _targetL.set(pose.leftHandPos[0], pose.leftHandPos[1], pose.leftHandPos[2]);

    const rightIK = solveTwoBoneIK(
      RIGHT_SHOULDER,
      _targetR,
      RIGHT_POLE,
      UPPER_ARM_LEN,
      LOWER_ARM_LEN,
    );
    const leftIK = solveTwoBoneIK(LEFT_SHOULDER, _targetL, LEFT_POLE, UPPER_ARM_LEN, LOWER_ARM_LEN);

    alignLimbMesh(rightUpperArmRef.current, RIGHT_SHOULDER, rightIK.elbowPosition);
    alignLimbMesh(rightLowerArmRef.current, rightIK.elbowPosition, rightIK.handPosition);
    rightElbowRef.current?.position.copy(rightIK.elbowPosition);
    if (rightHandRef.current) {
      rightHandRef.current.position.copy(rightIK.handPosition);
      rightHandRef.current.rotation.set(0.15, 0, pose.rightWristRoll);
    }

    alignLimbMesh(leftUpperArmRef.current, LEFT_SHOULDER, leftIK.elbowPosition);
    alignLimbMesh(leftLowerArmRef.current, leftIK.elbowPosition, leftIK.handPosition);
    leftElbowRef.current?.position.copy(leftIK.elbowPosition);
    if (leftHandRef.current) {
      leftHandRef.current.position.copy(leftIK.handPosition);
      leftHandRef.current.rotation.set(0.15, 0, 0);
    }

    if (headRef.current) {
      headRef.current.rotation.x = pose.headNodRad;
    }

    if (showTrail && lineRef.current) {
      const points = sampleDeterministicTrail(
        (ts) => samplePose(ts).rightHandPos,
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
  });

  return (
    <group name="avatar_root" scale={[mirrored ? -1 : 1, 1, 1]}>
      <group name="torso">
        <mesh position={[0, 0.96, 0]} material={bodyMaterial} castShadow receiveShadow>
          <cylinderGeometry args={[0.145, 0.135, 0.16, 24]} />
        </mesh>
        <mesh position={[0, 1.14, 0]} material={bodyMaterial} castShadow receiveShadow>
          <cylinderGeometry args={[0.155, 0.135, 0.24, 24]} />
        </mesh>
        <mesh position={[0, 1.35, 0]} material={bodyMaterial} castShadow receiveShadow>
          <capsuleGeometry args={[0.165, 0.16, 12, 24]} />
        </mesh>
        <mesh position={RIGHT_SHOULDER} material={bodyMaterial} castShadow>
          <sphereGeometry args={[0.058, 16, 16]} />
        </mesh>
        <mesh position={LEFT_SHOULDER} material={bodyMaterial} castShadow>
          <sphereGeometry args={[0.058, 16, 16]} />
        </mesh>
        <mesh position={[0, 1.54, 0]} material={bodyMaterial} castShadow>
          <cylinderGeometry args={[0.05, 0.058, 0.1, 16]} />
        </mesh>

        {/* Unit-height limb cylinders scaled cleanly in useFrame */}
        <mesh ref={rightUpperArmRef} material={bodyMaterial} castShadow receiveShadow>
          <cylinderGeometry args={[0.044, 0.036, 1, 16]} />
        </mesh>
        <mesh ref={rightElbowRef} material={bodyMaterial} castShadow>
          <sphereGeometry args={[0.038, 14, 14]} />
        </mesh>
        <mesh ref={rightLowerArmRef} material={bodyMaterial} castShadow receiveShadow>
          <cylinderGeometry args={[0.034, 0.026, 1, 16]} />
        </mesh>

        <mesh ref={leftUpperArmRef} material={bodyMaterial} castShadow receiveShadow>
          <cylinderGeometry args={[0.044, 0.036, 1, 16]} />
        </mesh>
        <mesh ref={leftElbowRef} material={bodyMaterial} castShadow>
          <sphereGeometry args={[0.038, 14, 14]} />
        </mesh>
        <mesh ref={leftLowerArmRef} material={bodyMaterial} castShadow receiveShadow>
          <cylinderGeometry args={[0.034, 0.026, 1, 16]} />
        </mesh>
      </group>

      {/* Head submesh — hidden cleanly via `visible={!hideHead}` in 1st-person view */}
      <group ref={headRef} name="head" visible={!hideHead} position={[0, 1.66, 0]}>
        <mesh material={bodyMaterial} castShadow receiveShadow>
          <capsuleGeometry args={[0.092, 0.065, 14, 24]} />
        </mesh>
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

      <HandSubmesh name="rightHand" side={1} material={handMaterial} groupRef={rightHandRef} />
      <HandSubmesh name="leftHand" side={-1} material={handMaterial} groupRef={leftHandRef} />

      <Line
        ref={lineRef}
        visible={showTrail}
        points={initialTrailPoints}
        color="#1d4ed8"
        lineWidth={3}
        transparent
        opacity={0.9}
      />
    </group>
  );
}

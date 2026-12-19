"use client";

import {
  type FingerspellingTimeline,
  type HandPoseMap,
  type QuaternionTuple,
  createClayMaterial,
  sampleDeterministicTrail,
  sampleFingerspellingFrame,
} from "@libras/avatar-engine";
import { Line, OrbitControls, PerspectiveCamera, View } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { type ComponentRef, type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

interface FingerConfig {
  prefix: string;
  basePos: [number, number, number];
  lengths: [number, number, number];
  radius: number;
}

const FINGER_CONFIGS: readonly FingerConfig[] = [
  {
    prefix: "rightIndex",
    basePos: [-0.033, 0.052, 0],
    lengths: [0.04, 0.026, 0.02],
    radius: 0.0092,
  },
  {
    prefix: "rightMiddle",
    basePos: [-0.011, 0.056, 0],
    lengths: [0.044, 0.029, 0.021],
    radius: 0.0095,
  },
  { prefix: "rightRing", basePos: [0.012, 0.052, 0], lengths: [0.04, 0.026, 0.02], radius: 0.009 },
  {
    prefix: "rightLittle",
    basePos: [0.033, 0.045, 0],
    lengths: [0.032, 0.021, 0.017],
    radius: 0.008,
  },
];

const IDENTITY_QUAT = new THREE.Quaternion();
const TARGET_QUAT = new THREE.Quaternion();
const TARGET_POS = new THREE.Vector3();
const TARGET_EULER = new THREE.Euler();
const TARGET_WRIST_QUAT = new THREE.Quaternion();
const TRAIL_SAMPLES = 24;

function tupleToQuat(tuple: QuaternionTuple | undefined, out: THREE.Quaternion): THREE.Quaternion {
  if (!tuple) {
    return out.copy(IDENTITY_QUAT);
  }
  return out.set(tuple[0], tuple[1], tuple[2], tuple[3]).normalize();
}

interface FingerspellingHandRigProps {
  timeline: FingerspellingTimeline;
  timeRef: RefObject<number>;
  posesByCode: Readonly<Record<string, HandPoseMap>>;
  mirrored: boolean;
  showTrail: boolean;
  onSegmentChange?: ((segmentIndex: number) => void) | undefined;
}

function FingerspellingHandRig({
  timeline,
  timeRef,
  posesByCode,
  mirrored,
  showTrail,
  onSegmentChange,
}: FingerspellingHandRigProps) {
  const material = useMemo(() => createClayMaterial(), []);
  const jointMaterial = useMemo(
    () => createClayMaterial({ color: "#9aa2ad", roughness: 0.72 }),
    [],
  );

  const wristRef = useRef<THREE.Group>(null);
  const jointRefs = useRef<Record<string, THREE.Group | null>>({});
  const lineRef = useRef<ComponentRef<typeof Line>>(null);
  const trailBufferRef = useRef<number[]>(new Array<number>(TRAIL_SAMPLES * 3).fill(0));
  const lastSegmentRef = useRef<number>(-2);

  const initialTrailPoints = useMemo<[number, number, number][]>(
    () =>
      sampleDeterministicTrail(
        (t) => {
          const s = sampleFingerspellingFrame(timeline, t);
          return [s.positionOffset[0], s.positionOffset[1] + 0.04, s.positionOffset[2]];
        },
        0,
        0.55,
        TRAIL_SAMPLES,
      ),
    [timeline],
  );

  useEffect(() => {
    if (timeline.normalizedText.length >= 0) {
      lastSegmentRef.current = -2;
    }
  }, [timeline.normalizedText]);

  useEffect(() => {
    return () => {
      material.dispose();
      jointMaterial.dispose();
    };
  }, [material, jointMaterial]);

  useFrame((_state, delta) => {
    const t = timeRef.current;
    const sample = sampleFingerspellingFrame(timeline, t);

    if (sample.segmentIndex !== lastSegmentRef.current) {
      lastSegmentRef.current = sample.segmentIndex;
      onSegmentChange?.(sample.segmentIndex);
    }

    const alpha = Math.min(1, delta * 14);
    const pose = sample.cmCode ? posesByCode[sample.cmCode] : undefined;

    for (const [boneName, group] of Object.entries(jointRefs.current)) {
      if (!group) {
        continue;
      }
      tupleToQuat(pose?.[boneName], TARGET_QUAT);
      group.quaternion.slerp(TARGET_QUAT, alpha);
    }

    if (wristRef.current) {
      TARGET_POS.set(
        sample.positionOffset[0],
        sample.positionOffset[1] - 0.02,
        sample.positionOffset[2],
      );
      wristRef.current.position.lerp(TARGET_POS, Math.min(1, delta * 18));

      TARGET_EULER.set(sample.rotationEuler[0], sample.rotationEuler[1], sample.rotationEuler[2]);
      TARGET_WRIST_QUAT.setFromEuler(TARGET_EULER);
      wristRef.current.quaternion.slerp(TARGET_WRIST_QUAT, Math.min(1, delta * 14));
    }

    if (showTrail && lineRef.current) {
      const points = sampleDeterministicTrail(
        (ts) => {
          const s = sampleFingerspellingFrame(timeline, ts);
          return [s.positionOffset[0], s.positionOffset[1] + 0.04, s.positionOffset[2]];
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
  });

  const registerJoint = (name: string) => (el: THREE.Group | null) => {
    jointRefs.current[name] = el;
  };

  return (
    <group scale={[mirrored ? -1 : 1, 1, 1]}>
      <group ref={wristRef} position={[0, -0.02, 0]}>
        <mesh position={[0, -0.08, 0]} material={material} castShadow receiveShadow>
          <cylinderGeometry args={[0.034, 0.038, 0.09, 20]} />
        </mesh>
        <mesh position={[0, 0.005, 0]} material={material} castShadow receiveShadow>
          <boxGeometry args={[0.088, 0.095, 0.028]} />
        </mesh>

        {/* Thumb chain (VRM 1.0) */}
        <group position={[-0.046, 0.002, 0.02]} rotation={[0, 0.2, 0.05]}>
          <group ref={registerJoint("rightThumbMetacarpal")}>
            <mesh material={jointMaterial}>
              <sphereGeometry args={[0.011, 12, 12]} />
            </mesh>
            <mesh position={[0, 0.014, 0]} material={material} castShadow>
              <capsuleGeometry args={[0.01, 0.016, 8, 12]} />
            </mesh>
            <group position={[0, 0.028, 0]} ref={registerJoint("rightThumbProximal")}>
              <mesh material={jointMaterial}>
                <sphereGeometry args={[0.01, 12, 12]} />
              </mesh>
              <mesh position={[0, 0.012, 0]} material={material} castShadow>
                <capsuleGeometry args={[0.0092, 0.014, 8, 12]} />
              </mesh>
              <group position={[0, 0.024, 0]} ref={registerJoint("rightThumbDistal")}>
                <mesh material={jointMaterial}>
                  <sphereGeometry args={[0.0088, 12, 12]} />
                </mesh>
                <mesh position={[0, 0.01, 0]} material={material} castShadow>
                  <capsuleGeometry args={[0.0082, 0.011, 8, 12]} />
                </mesh>
              </group>
            </group>
          </group>
        </group>

        {/* 4 Finger chains */}
        {FINGER_CONFIGS.map((finger) => {
          const [l1, l2, l3] = finger.lengths;
          return (
            <group key={finger.prefix} position={finger.basePos}>
              <group ref={registerJoint(`${finger.prefix}Proximal`)}>
                <mesh material={jointMaterial}>
                  <sphereGeometry args={[finger.radius * 1.05, 12, 12]} />
                </mesh>
                <mesh position={[0, l1 * 0.5, 0]} material={material} castShadow>
                  <capsuleGeometry
                    args={[finger.radius, Math.max(0.006, l1 - finger.radius), 8, 12]}
                  />
                </mesh>
                <group position={[0, l1, 0]} ref={registerJoint(`${finger.prefix}Intermediate`)}>
                  <mesh material={jointMaterial}>
                    <sphereGeometry args={[finger.radius * 0.95, 12, 12]} />
                  </mesh>
                  <mesh position={[0, l2 * 0.5, 0]} material={material} castShadow>
                    <capsuleGeometry
                      args={[
                        finger.radius * 0.92,
                        Math.max(0.005, l2 - finger.radius * 0.9),
                        8,
                        12,
                      ]}
                    />
                  </mesh>
                  <group position={[0, l2, 0]} ref={registerJoint(`${finger.prefix}Distal`)}>
                    <mesh material={jointMaterial}>
                      <sphereGeometry args={[finger.radius * 0.85, 12, 12]} />
                    </mesh>
                    <mesh position={[0, l3 * 0.5, 0]} material={material} castShadow>
                      <capsuleGeometry
                        args={[
                          finger.radius * 0.82,
                          Math.max(0.004, l3 - finger.radius * 0.8),
                          8,
                          12,
                        ]}
                      />
                    </mesh>
                  </group>
                </group>
              </group>
            </group>
          );
        })}
      </group>

      <Line
        ref={lineRef}
        visible={showTrail}
        points={initialTrailPoints}
        color="#d9926b"
        lineWidth={3}
        transparent
        opacity={0.9}
      />
    </group>
  );
}

export interface FingerspellingViewportProps {
  timeline: FingerspellingTimeline;
  timeRef: RefObject<number>;
  posesByCode: Readonly<Record<string, HandPoseMap>>;
  mirrored: boolean;
  showTrail: boolean;
  label?: string;
  className?: string;
  onSegmentChange?: ((segmentIndex: number) => void) | undefined;
}

export function FingerspellingViewport({
  timeline,
  timeRef,
  posesByCode,
  mirrored,
  showTrail,
  label,
  className = "",
  onSegmentChange,
}: FingerspellingViewportProps) {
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
        <PerspectiveCamera makeDefault fov={35} near={0.02} far={20} position={[0, 0.04, 0.46]} />

        <ambientLight intensity={0.58} />
        <directionalLight position={[1.5, 2.2, 2.0]} intensity={1.3} color="#fffbf5" castShadow />
        <directionalLight position={[-1.5, 1.2, 1.2]} intensity={0.6} color="#e2ece9" />
        <directionalLight position={[0, 1.6, -2.0]} intensity={1.0} color="#cbd5e1" />

        <FingerspellingHandRig
          timeline={timeline}
          timeRef={timeRef}
          posesByCode={posesByCode}
          mirrored={mirrored}
          showTrail={showTrail}
          onSegmentChange={onSegmentChange}
        />

        <OrbitControls
          enableDamping
          dampingFactor={0.08}
          minDistance={0.25}
          maxDistance={0.8}
          target={new THREE.Vector3(0, 0.03, 0)}
        />
      </View>
    </div>
  );
}

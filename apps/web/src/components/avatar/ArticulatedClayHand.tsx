"use client";

import { type HandPoseMap, type QuaternionTuple, createClayMaterial } from "@libras/avatar-engine";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

interface ArticulatedClayHandProps {
  pose: HandPoseMap;
  mirrored?: boolean;
}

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

function tupleToQuat(tuple: QuaternionTuple | undefined, out: THREE.Quaternion): THREE.Quaternion {
  if (!tuple) {
    return out.copy(IDENTITY_QUAT);
  }
  return out.set(tuple[0], tuple[1], tuple[2], tuple[3]).normalize();
}

/**
 * Articulated 15-joint clay hand driven directly by `handshapes.pose_json`
 * (VRM 1.0 finger bone quaternions) with smooth slerp transitions.
 */
export function ArticulatedClayHand({ pose, mirrored = false }: ArticulatedClayHandProps) {
  const material = useMemo(() => createClayMaterial(), []);
  const jointMaterial = useMemo(
    () => createClayMaterial({ color: "#9aa2ad", roughness: 0.72 }),
    [],
  );

  const jointRefs = useRef<Record<string, THREE.Group | null>>({});

  useEffect(() => {
    return () => {
      material.dispose();
      jointMaterial.dispose();
    };
  }, [material, jointMaterial]);

  useFrame((_state, delta) => {
    const alpha = Math.min(1, delta * 12);
    for (const [boneName, group] of Object.entries(jointRefs.current)) {
      if (!group) {
        continue;
      }
      tupleToQuat(pose[boneName], TARGET_QUAT);
      group.quaternion.slerp(TARGET_QUAT, alpha);
    }
  });

  const registerJoint = (name: string) => (el: THREE.Group | null) => {
    jointRefs.current[name] = el;
  };

  return (
    <group scale={[mirrored ? -1 : 1, 1, 1]} position={[0, -0.02, 0]}>
      {/* Wrist + Forearm stub */}
      <mesh position={[0, -0.08, 0]} material={material} castShadow receiveShadow>
        <cylinderGeometry args={[0.034, 0.038, 0.09, 20]} />
      </mesh>

      {/* Palm */}
      <mesh position={[0, 0.005, 0]} material={material} castShadow receiveShadow>
        <boxGeometry args={[0.088, 0.095, 0.028]} />
      </mesh>

      {/* Thumb chain: ThumbMetacarpal -> ThumbProximal -> ThumbDistal (VRM 1.0) */}
      <group position={[-0.048, -0.015, 0.014]} rotation={[0, 0.45, 0.45]}>
        <group ref={registerJoint("rightThumbMetacarpal")}>
          <mesh material={jointMaterial}>
            <sphereGeometry args={[0.0115, 12, 12]} />
          </mesh>
          <mesh position={[0, 0.018, 0]} material={material} castShadow>
            <capsuleGeometry args={[0.0105, 0.022, 8, 12]} />
          </mesh>
          <group position={[0, 0.036, 0]} ref={registerJoint("rightThumbProximal")}>
            <mesh material={jointMaterial}>
              <sphereGeometry args={[0.0105, 12, 12]} />
            </mesh>
            <mesh position={[0, 0.015, 0]} material={material} castShadow>
              <capsuleGeometry args={[0.0095, 0.018, 8, 12]} />
            </mesh>
            <group position={[0, 0.03, 0]} ref={registerJoint("rightThumbDistal")}>
              <mesh material={jointMaterial}>
                <sphereGeometry args={[0.0092, 12, 12]} />
              </mesh>
              <mesh position={[0, 0.012, 0]} material={material} castShadow>
                <capsuleGeometry args={[0.0085, 0.014, 8, 12]} />
              </mesh>
            </group>
          </group>
        </group>
      </group>

      {/* 4 Finger chains: Proximal -> Intermediate -> Distal */}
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
                    args={[finger.radius * 0.92, Math.max(0.005, l2 - finger.radius * 0.9), 8, 12]}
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
  );
}

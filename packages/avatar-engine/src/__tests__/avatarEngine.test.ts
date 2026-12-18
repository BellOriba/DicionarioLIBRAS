import { describe, expect, test } from "bun:test";
import * as THREE from "three";
import {
  ARKIT_52_BLENDSHAPES,
  RECOMMENDED_ANATOMICAL_ANCHORS,
  REQUIRED_AVATAR_SUBMESHES,
  REQUIRED_CORE_BONES,
  REQUIRED_FINGER_BONES,
  applyArkitBlendshapes,
  applyHandPose,
  buildBoneIndex,
  cloneAvatarHierarchy,
  createClayMaterial,
  disposeAvatarHierarchy,
  sampleDeterministicTrail,
  solveTwoBoneIK,
  updateLowerArmTwistBone,
  validateAvatarRig,
} from "../index";

function createCompliantSyntheticRig(): THREE.Group {
  const root = new THREE.Group();
  root.name = "avatar_clay_v1";

  // 4 required submeshes
  for (const name of REQUIRED_AVATAR_SUBMESHES) {
    const geom = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const mesh = new THREE.Mesh(geom, createClayMaterial());
    mesh.name = name;

    if (name === "head") {
      mesh.morphTargetDictionary = {};
      mesh.morphTargetInfluences = [];
      ARKIT_52_BLENDSHAPES.forEach((shape, idx) => {
        if (mesh.morphTargetDictionary && mesh.morphTargetInfluences) {
          mesh.morphTargetDictionary[shape] = idx;
          mesh.morphTargetInfluences[idx] = 0;
        }
      });
    }

    root.add(mesh);
  }

  // Required core + 30 finger bones
  for (const boneName of [...REQUIRED_CORE_BONES, ...REQUIRED_FINGER_BONES]) {
    const bone = new THREE.Bone();
    bone.name = boneName;
    root.add(bone);
  }

  // Recommended anatomical anchors
  for (const anchorName of RECOMMENDED_ANATOMICAL_ANCHORS) {
    const anchor = new THREE.Object3D();
    anchor.name = anchorName;
    root.add(anchor);
  }

  return root;
}

describe("validateAvatarRig", () => {
  test("passes on a fully compliant VRM 1.0 + ARKit 52 rig", () => {
    const rig = createCompliantSyntheticRig();
    const report = validateAvatarRig(rig);

    expect(report.valid).toBe(true);
    expect(report.missingSubmeshes).toEqual([]);
    expect(report.missingCoreBones).toEqual([]);
    expect(report.missingFingerBones).toEqual([]);
    expect(report.forbiddenBonesFound).toEqual([]);
    expect(report.missingBlendshapes).toEqual([]);
    expect(report.missingAnchors).toEqual([]);
  });

  test("fails when forbidden ThumbIntermediate bone is present", () => {
    const rig = createCompliantSyntheticRig();
    const forbidden = new THREE.Bone();
    forbidden.name = "rightThumbIntermediate";
    rig.add(forbidden);

    const report = validateAvatarRig(rig);
    expect(report.valid).toBe(false);
    expect(report.forbiddenBonesFound).toEqual(["rightThumbIntermediate"]);
  });

  test("reports missing submeshes and ARKit blendshapes", () => {
    const empty = new THREE.Group();
    const report = validateAvatarRig(empty);

    expect(report.valid).toBe(false);
    expect(report.missingSubmeshes.length).toBe(4);
    expect(report.missingBlendshapes.length).toBe(52);
    expect(report.missingFingerBones.length).toBe(30);
  });
});

describe("poseApplier & lowerArmTwist", () => {
  test("applies finger quaternions and ARKit weights safely", () => {
    const rig = createCompliantSyntheticRig();
    const boneIndex = buildBoneIndex(rig);

    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.6, 0, 0));
    const applied = applyHandPose(boneIndex, { rightIndexProximal: [q.x, q.y, q.z, q.w] }, 1);
    expect(applied).toBe(1);

    const bone = boneIndex.get("rightIndexProximal");
    expect(bone).toBeDefined();
    expect(bone?.quaternion.angleTo(q)).toBeLessThan(1e-5);

    const head = rig.getObjectByName("head") as THREE.Mesh;
    const morphApplied = applyArkitBlendshapes(head, {
      browInnerUp: 0.75,
      cheekPuff: 1.5, // should clamp to 1.0
    });
    expect(morphApplied).toBe(2);
    const browIdx = head.morphTargetDictionary?.browInnerUp ?? -1;
    const cheekIdx = head.morphTargetDictionary?.cheekPuff ?? -1;
    expect(head.morphTargetInfluences?.[browIdx]).toBeCloseTo(0.75, 5);
    expect(head.morphTargetInfluences?.[cheekIdx]).toBe(1);
  });

  test("drives lowerArmTwist from wrist pronation/supination", () => {
    const rig = createCompliantSyntheticRig();
    const boneIndex = buildBoneIndex(rig);
    const rightHand = boneIndex.get("rightHand");
    rightHand?.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);

    const ok = updateLowerArmTwistBone(boneIndex, "right", 0.5);
    expect(ok).toBe(true);

    const twistBone = boneIndex.get("rightLowerArmTwist");
    const expected = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      Math.PI / 4,
    );
    expect(twistBone?.quaternion.angleTo(expected)).toBeLessThan(1e-4);
  });
});

describe("IK, materials & deterministic trail", () => {
  test("solveTwoBoneIK preserves upper and lower arm lengths", () => {
    const shoulder = new THREE.Vector3(0.2, 1.4, 0);
    const target = new THREE.Vector3(0.1, 1.35, 0.35);
    const pole = new THREE.Vector3(0.45, 1.1, -0.2);

    const result = solveTwoBoneIK(shoulder, target, pole, 0.28, 0.26);
    expect(result.elbowPosition.distanceTo(shoulder)).toBeCloseTo(0.28, 4);
    expect(result.handPosition.distanceTo(result.elbowPosition)).toBeCloseTo(0.26, 4);
    expect(result.handPosition.distanceTo(target)).toBeLessThan(1e-4);
  });

  test("cloneAvatarHierarchy clones materials per instance without sharing refs", () => {
    const rig = createCompliantSyntheticRig();
    const cloneA = cloneAvatarHierarchy(rig);
    const cloneB = cloneAvatarHierarchy(rig);

    const handA = cloneA.getObjectByName("rightHand") as THREE.Mesh;
    const handB = cloneB.getObjectByName("rightHand") as THREE.Mesh;

    expect(handA.material).not.toBe(handB.material);

    disposeAvatarHierarchy(cloneA);
    disposeAvatarHierarchy(cloneB);
  });

  test("sampleDeterministicTrail produces identical points for the same timestamp", () => {
    const sampler = (t: number): [number, number, number] => [t, Math.sin(t), 0];
    const run1 = sampleDeterministicTrail(sampler, 1.2, 0.5, 10);
    const run2 = sampleDeterministicTrail(sampler, 1.2, 0.5, 10);

    expect(run1).toEqual(run2);
    expect(run1.length).toBe(10);
    expect(run1[0]?.[0]).toBeCloseTo(0.7, 5);
    expect(run1[9]?.[0]).toBeCloseTo(1.2, 5);
  });
});

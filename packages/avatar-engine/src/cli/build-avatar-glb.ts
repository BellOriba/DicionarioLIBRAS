/**
 * Headless MIT-licensed generator for `avatar_clay_v1.glb` (pure glTF 2.0).
 *
 * Produces a fully rigged clay avatar complying with `docs/mvp-architecture.md` §5.1:
 * - 4 separate SkinnedMesh submeshes: `head`, `torso`, `leftHand`, `rightHand`
 * - 18 core bones (VRM 1.0 naming + `leftLowerArmTwist` / `rightLowerArmTwist`)
 * - 30 finger bones (15/hand, `ThumbMetacarpal/Proximal/Distal`, zero `ThumbIntermediate`)
 * - 52 bilateral ARKit morph targets on `head` with real facial deformation deltas
 * - 15 anatomical empty anchor sockets (`anchor_forehead`, `anchor_mouth`, etc.)
 */

import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createClayMaterial } from "../materials";
import { ARKIT_52_BLENDSHAPES, validateAvatarRig } from "../rigContract";

interface SkinnedPartSpec {
  geometry: THREE.BufferGeometry;
  boneIndex: number;
}

function buildSkinnedGeometry(parts: SkinnedPartSpec[]): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    const geom = part.geometry.clone();
    // Ensure consistent attributes (position + normal only) while preserving index buffer
    for (const key of Object.keys(geom.attributes)) {
      if (key !== "position" && key !== "normal") {
        geom.deleteAttribute(key);
      }
    }
    if (!geom.getAttribute("normal")) {
      geom.computeVertexNormals();
    }

    const count = geom.getAttribute("position").count;
    const skinIndices = new Uint16Array(count * 4);
    const skinWeights = new Float32Array(count * 4);
    for (let i = 0; i < count; i += 1) {
      skinIndices[i * 4] = part.boneIndex;
      skinWeights[i * 4] = 1.0;
    }
    geom.setAttribute("skinIndex", new THREE.BufferAttribute(skinIndices, 4));
    geom.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeights, 4));
    prepared.push(geom);
  }

  const merged = mergeGeometries(prepared, false);
  if (!merged) {
    throw new Error("Failed to merge skinned geometries");
  }
  for (const g of prepared) {
    g.dispose();
  }
  return merged;
}

function addBone(
  name: string,
  parent: THREE.Object3D,
  pos: [number, number, number],
  bones: THREE.Bone[],
  boneMap: Map<string, number>,
): THREE.Bone {
  const bone = new THREE.Bone();
  bone.name = name;
  bone.position.set(pos[0], pos[1], pos[2]);
  parent.add(bone);
  boneMap.set(name, bones.length);
  bones.push(bone);
  return bone;
}

function addAnchor(name: string, parent: THREE.Object3D, pos: [number, number, number]): void {
  const anchor = new THREE.Object3D();
  anchor.name = name;
  anchor.position.set(pos[0], pos[1], pos[2]);
  parent.add(anchor);
}

function buildHeadGeometryWith52Arkit(headBoneIdx: number): THREE.BufferGeometry {
  // Smooth indexed anatomical head sphere (compact vertex count for 52 ARKit morph targets)
  const sphere = new THREE.SphereGeometry(0.105, 24, 18);
  const posAttr = sphere.getAttribute("position");
  for (let i = 0; i < posAttr.count; i += 1) {
    let x = posAttr.getX(i);
    let y = posAttr.getY(i);
    let z = posAttr.getZ(i);
    // Elongate vertically + narrow jaw slightly
    y *= 1.24;
    if (y < 0) {
      x *= 0.86 + 0.14 * (1 + y / 0.13);
      z *= 0.92;
    }
    // Subtle nose ridge at front (+Z)
    if (z > 0.075 && Math.abs(x) < 0.022 && y > -0.025 && y < 0.028) {
      const noseFactor = (1 - Math.abs(x) / 0.022) * (1 - Math.abs(y - 0.002) / 0.03);
      z += Math.max(0, noseFactor) * 0.022;
    }
    // Subtle brow ridge
    if (z > 0.065 && y > 0.028 && y < 0.055 && Math.abs(x) < 0.065) {
      z += 0.008;
    }
    posAttr.setXYZ(i, x, y, z);
  }
  sphere.computeVertexNormals();

  const geom = buildSkinnedGeometry([{ geometry: sphere, boneIndex: headBoneIdx }]);
  sphere.dispose();

  const basePos = geom.getAttribute("position");
  const count = basePos.count;

  // Add all 52 ARKit morph targets with meaningful localized facial deltas
  const morphPositions: THREE.BufferAttribute[] = [];
  for (const shapeName of ARKIT_52_BLENDSHAPES) {
    const delta = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const x = basePos.getX(i);
      const y = basePos.getY(i);
      const z = basePos.getZ(i);
      if (z < 0.04) {
        continue;
      }

      let dx = 0;
      let dy = 0;
      let dz = 0;

      const isLeft = x < -0.005;
      const isRight = x > 0.005;
      const sideOk = shapeName.endsWith("Left")
        ? isLeft
        : shapeName.endsWith("Right")
          ? isRight
          : true;

      if (shapeName.startsWith("brow") && sideOk && y > 0.025 && y < 0.065 && Math.abs(x) < 0.07) {
        dy = shapeName.includes("Down") ? -0.012 : 0.014;
      } else if (
        shapeName.startsWith("eye") &&
        sideOk &&
        y > 0.0 &&
        y < 0.032 &&
        Math.abs(x) > 0.015 &&
        Math.abs(x) < 0.06
      ) {
        dy = shapeName.includes("Wide") ? 0.008 : -0.007;
      } else if (
        shapeName.startsWith("cheek") &&
        sideOk &&
        y > -0.045 &&
        y < 0.005 &&
        Math.abs(x) > 0.035
      ) {
        dz = shapeName === "cheekPuff" ? 0.018 : 0.008;
        dx = shapeName === "cheekPuff" ? Math.sign(x) * 0.012 : 0;
      } else if (shapeName.startsWith("jaw") && y < -0.035) {
        dy = shapeName === "jawOpen" ? -0.024 : -0.005;
        dz = shapeName === "jawForward" ? 0.012 : 0;
      } else if (
        shapeName.startsWith("mouth") &&
        sideOk &&
        y > -0.075 &&
        y < -0.02 &&
        Math.abs(x) < 0.055
      ) {
        if (shapeName.includes("Smile")) {
          dy = 0.01;
          dx = Math.sign(x) * 0.008;
        } else if (shapeName.includes("Frown")) {
          dy = -0.01;
        } else if (shapeName === "mouthPucker" || shapeName === "mouthFunnel") {
          dz = 0.016;
          dx = -x * 0.2;
        } else {
          dz = 0.006;
        }
      } else if (shapeName.startsWith("nose") && sideOk && y > -0.015 && y < 0.025) {
        dy = 0.006;
      }

      delta[i * 3] = dx;
      delta[i * 3 + 1] = dy;
      delta[i * 3 + 2] = dz;
    }

    const attr = new THREE.BufferAttribute(delta, 3);
    attr.name = shapeName;
    morphPositions.push(attr);
  }

  geom.morphAttributes.position = morphPositions;
  geom.morphTargetsRelative = true;
  return geom;
}

function buildHandSkinnedParts(
  side: "left" | "right",
  boneMap: Map<string, number>,
  bones: THREE.Bone[],
): SkinnedPartSpec[] {
  const s = side === "right" ? 1 : -1;
  const parts: SkinnedPartSpec[] = [];
  const handIdx = boneMap.get(`${side}Hand`) ?? 0;
  const handBone = bones[handIdx];
  if (!handBone) {
    return parts;
  }

  const handWorld = new THREE.Vector3();
  handBone.getWorldPosition(handWorld);

  // Palm mesh centered at hand bone
  const palm = new THREE.BoxGeometry(0.082, 0.09, 0.026, 2, 2, 2);
  palm.translate(handWorld.x, handWorld.y + 0.045, handWorld.z);
  parts.push({ geometry: palm, boneIndex: handIdx });

  const fingerPrefix = side === "right" ? "right" : "left";
  const fingerDefs: Array<{
    name: string;
    segs: [string, string, string];
    lens: [number, number, number];
    r: number;
  }> = [
    {
      name: "Thumb",
      segs: ["Metacarpal", "Proximal", "Distal"],
      lens: [0.028, 0.024, 0.019],
      r: 0.0095,
    },
    {
      name: "Index",
      segs: ["Proximal", "Intermediate", "Distal"],
      lens: [0.038, 0.025, 0.019],
      r: 0.0085,
    },
    {
      name: "Middle",
      segs: ["Proximal", "Intermediate", "Distal"],
      lens: [0.042, 0.028, 0.02],
      r: 0.0088,
    },
    {
      name: "Ring",
      segs: ["Proximal", "Intermediate", "Distal"],
      lens: [0.038, 0.025, 0.019],
      r: 0.0084,
    },
    {
      name: "Little",
      segs: ["Proximal", "Intermediate", "Distal"],
      lens: [0.03, 0.02, 0.016],
      r: 0.0074,
    },
  ];

  for (const f of fingerDefs) {
    for (let segIdx = 0; segIdx < 3; segIdx += 1) {
      const boneName = `${fingerPrefix}${f.name}${f.segs[segIdx]}`;
      const bIdx = boneMap.get(boneName);
      if (bIdx === undefined) {
        continue;
      }
      const bone = bones[bIdx];
      if (!bone) {
        continue;
      }
      const worldPos = new THREE.Vector3();
      bone.getWorldPosition(worldPos);
      const len = f.lens[segIdx] ?? 0.02;
      const cap = new THREE.CapsuleGeometry(
        f.r * (1 - segIdx * 0.07),
        Math.max(0.004, len - f.r),
        4,
        10,
      );
      cap.translate(worldPos.x, worldPos.y + len * 0.5, worldPos.z);
      parts.push({ geometry: cap, boneIndex: bIdx });
    }
  }

  // Slight thumb offset marker already encoded in bone world positions (unused s keeps signature clear)
  void s;
  return parts;
}

function buildAvatarScene(): THREE.Group {
  const root = new THREE.Group();
  root.name = "avatar_clay_v1";

  const bones: THREE.Bone[] = [];
  const boneMap = new Map<string, number>();

  // 1. Core spine & head hierarchy (VRM 1.0 naming)
  const hips = addBone("hips", root, [0, 0.95, 0], bones, boneMap);
  const spine = addBone("spine", hips, [0, 0.14, 0], bones, boneMap);
  const chest = addBone("chest", spine, [0, 0.16, 0], bones, boneMap);
  const upperChest = addBone("upperChest", chest, [0, 0.16, 0], bones, boneMap);
  const neck = addBone("neck", upperChest, [0, 0.12, 0], bones, boneMap);
  const head = addBone("head", neck, [0, 0.11, 0], bones, boneMap);
  addBone("leftEye", head, [-0.032, 0.02, 0.088], bones, boneMap);
  addBone("rightEye", head, [0.032, 0.02, 0.088], bones, boneMap);

  // 2. Arms + lowerArmTwist + 30 finger bones (15 per hand)
  const buildArmAndHand = (side: "left" | "right") => {
    const s = side === "right" ? 1 : -1;
    const shoulder = addBone(`${side}Shoulder`, upperChest, [s * 0.07, 0.06, 0], bones, boneMap);
    const upperArm = addBone(`${side}UpperArm`, shoulder, [s * 0.12, -0.02, 0], bones, boneMap);
    const lowerArm = addBone(`${side}LowerArm`, upperArm, [0, -0.28, 0], bones, boneMap);
    const twist = addBone(`${side}LowerArmTwist`, lowerArm, [0, -0.14, 0], bones, boneMap);
    const hand = addBone(`${side}Hand`, twist, [0, -0.12, 0], bones, boneMap);

    // Thumb: ThumbMetacarpal -> ThumbProximal -> ThumbDistal (NO ThumbIntermediate)
    const thumbMeta = addBone(
      `${side}ThumbMetacarpal`,
      hand,
      [-s * 0.044, 0.025, 0.016],
      bones,
      boneMap,
    );
    const thumbProx = addBone(`${side}ThumbProximal`, thumbMeta, [0, 0.028, 0], bones, boneMap);
    addBone(`${side}ThumbDistal`, thumbProx, [0, 0.024, 0], bones, boneMap);

    // 4 fingers: Index, Middle, Ring, Little
    const fingerSpecs: Array<[string, number, number, number, number]> = [
      ["Index", -s * 0.031, 0.09, 0.038, 0.025],
      ["Middle", -s * 0.01, 0.093, 0.042, 0.028],
      ["Ring", s * 0.011, 0.09, 0.038, 0.025],
      ["Little", s * 0.031, 0.084, 0.03, 0.02],
    ];
    for (const [fName, xOff, yOff, l1, l2] of fingerSpecs) {
      const prox = addBone(`${side}${fName}Proximal`, hand, [xOff, yOff, 0], bones, boneMap);
      const inter = addBone(`${side}${fName}Intermediate`, prox, [0, l1, 0], bones, boneMap);
      addBone(`${side}${fName}Distal`, inter, [0, l2, 0], bones, boneMap);
    }

    return { shoulder, upperArm, lowerArm, twist, hand };
  };

  const leftArm = buildArmAndHand("left");
  const rightArm = buildArmAndHand("right");

  // 3. 15 Recommended anatomical anchor sockets
  addAnchor("anchor_forehead", head, [0, 0.065, 0.105]);
  addAnchor("anchor_nose", head, [0, 0.005, 0.12]);
  addAnchor("anchor_mouth", head, [0, -0.045, 0.105]);
  addAnchor("anchor_chin", head, [0, -0.095, 0.09]);
  addAnchor("anchor_cheek_l", head, [-0.075, -0.02, 0.075]);
  addAnchor("anchor_cheek_r", head, [0.075, -0.02, 0.075]);
  addAnchor("anchor_ear_l", head, [-0.105, 0.005, 0]);
  addAnchor("anchor_ear_r", head, [0.105, 0.005, 0]);
  addAnchor("anchor_neck", neck, [0, 0.02, 0.065]);
  addAnchor("anchor_chest", chest, [0, 0.06, 0.145]);
  addAnchor("anchor_shoulder_l", leftArm.shoulder, [-0.11, 0.03, 0.04]);
  addAnchor("anchor_shoulder_r", rightArm.shoulder, [0.11, 0.03, 0.04]);
  addAnchor("anchor_waist", hips, [0, 0.05, 0.135]);
  addAnchor("anchor_non_dom_hand", leftArm.hand, [0, 0.045, 0.02]);
  addAnchor("anchor_non_dom_forearm", leftArm.lowerArm, [0, -0.12, 0.04]);

  root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const clayMat = createClayMaterial();

  // 4. Build `head` SkinnedMesh (with 52 ARKit morph targets)
  const headIdx = boneMap.get("head") ?? 0;
  const headGeom = buildHeadGeometryWith52Arkit(headIdx);
  const headWorld = new THREE.Vector3();
  head.getWorldPosition(headWorld);
  headGeom.translate(headWorld.x, headWorld.y, headWorld.z);

  const headMesh = new THREE.SkinnedMesh(headGeom, clayMat.clone());
  headMesh.name = "mesh_head";
  headMesh.bind(skeleton);
  headMesh.morphTargetDictionary = {};
  headMesh.morphTargetInfluences = [];
  ARKIT_52_BLENDSHAPES.forEach((name, idx) => {
    if (headMesh.morphTargetDictionary && headMesh.morphTargetInfluences) {
      headMesh.morphTargetDictionary[name] = idx;
      headMesh.morphTargetInfluences[idx] = 0;
    }
  });
  root.add(headMesh);

  // 5. Build `torso` SkinnedMesh (pelvis + spine + chest + neck + arms)
  const torsoParts: SkinnedPartSpec[] = [];
  const addCylAtBone = (boneName: string, rTop: number, rBot: number, h: number, yOff = 0) => {
    const idx = boneMap.get(boneName);
    if (idx === undefined) return;
    const wp = new THREE.Vector3();
    bones[idx]?.getWorldPosition(wp);
    const g = new THREE.CylinderGeometry(rTop, rBot, h, 24, 2);
    g.translate(wp.x, wp.y + yOff, wp.z);
    torsoParts.push({ geometry: g, boneIndex: idx });
  };
  const addCapAtBone = (boneName: string, r: number, len: number, yOff = 0) => {
    const idx = boneMap.get(boneName);
    if (idx === undefined) return;
    const wp = new THREE.Vector3();
    bones[idx]?.getWorldPosition(wp);
    const g = new THREE.CapsuleGeometry(r, len, 12, 24);
    g.translate(wp.x, wp.y + yOff, wp.z);
    torsoParts.push({ geometry: g, boneIndex: idx });
  };

  addCylAtBone("hips", 0.145, 0.135, 0.16, 0);
  addCylAtBone("spine", 0.155, 0.138, 0.22, 0.06);
  addCapAtBone("chest", 0.168, 0.18, 0.08);
  addCylAtBone("neck", 0.052, 0.06, 0.12, 0.03);

  for (const side of ["left", "right"] as const) {
    addCapAtBone(`${side}UpperArm`, 0.044, 0.2, -0.14);
    addCapAtBone(`${side}LowerArm`, 0.036, 0.12, -0.07);
    addCapAtBone(`${side}LowerArmTwist`, 0.031, 0.11, -0.06);
  }

  const torsoMesh = new THREE.SkinnedMesh(buildSkinnedGeometry(torsoParts), clayMat.clone());
  torsoMesh.name = "mesh_torso";
  torsoMesh.bind(skeleton);
  root.add(torsoMesh);

  // 6. Build `leftHand` and `rightHand` SkinnedMeshes
  const leftHandMesh = new THREE.SkinnedMesh(
    buildSkinnedGeometry(buildHandSkinnedParts("left", boneMap, bones)),
    clayMat.clone(),
  );
  leftHandMesh.name = "mesh_leftHand";
  leftHandMesh.bind(skeleton);
  root.add(leftHandMesh);

  const rightHandMesh = new THREE.SkinnedMesh(
    buildSkinnedGeometry(buildHandSkinnedParts("right", boneMap, bones)),
    clayMat.clone(),
  );
  rightHandMesh.name = "mesh_rightHand";
  rightHandMesh.bind(skeleton);
  root.add(rightHandMesh);

  return root;
}

async function exportGlb(scene: THREE.Object3D): Promise<Uint8Array> {
  // Minimal browser global polyfill for Three.js GLTFExporter in headless Bun
  if (typeof globalThis.FileReader === "undefined") {
    class BunFileReader {
      result: ArrayBuffer | null = null;
      onloadend: (() => void) | null = null;
      readAsArrayBuffer(blob: Blob): void {
        blob.arrayBuffer().then((buf) => {
          this.result = buf;
          this.onloadend?.();
        });
      }
    }
    (globalThis as unknown as { FileReader: unknown }).FileReader = BunFileReader;
  }

  const exporter = new GLTFExporter();
  const glbBuffer = await new Promise<ArrayBuffer>((resolvePromise, rejectPromise) => {
    exporter.parse(
      scene,
      (result) => {
        if (result instanceof ArrayBuffer) {
          resolvePromise(result);
        } else {
          rejectPromise(new Error("Expected binary ArrayBuffer from GLTFExporter"));
        }
      },
      (err) => rejectPromise(err),
      { binary: true },
    );
  });

  return new Uint8Array(glbBuffer);
}

async function main(): Promise<void> {
  const avatar = buildAvatarScene();
  const preCheck = validateAvatarRig(avatar);
  if (!preCheck.valid) {
    console.error("Pre-export rig validation failed:", preCheck);
    process.exit(1);
  }

  const bytes = await exportGlb(avatar);
  const targets = [
    resolve(process.cwd(), "assets/avatar/avatar_clay_v1.glb"),
    resolve(process.cwd(), "apps/web/public/avatar/avatar_clay_v1.glb"),
  ];

  for (const outPath of targets) {
    await mkdir(dirname(outPath), { recursive: true });
    await writeFile(outPath, bytes);
    console.log(`Wrote ${outPath} (${(bytes.byteLength / 1024).toFixed(1)} KB)`);
  }
}

main().catch((err: unknown) => {
  console.error("Failed to build avatar_clay_v1.glb:", err);
  process.exit(1);
});

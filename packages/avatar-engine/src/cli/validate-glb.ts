import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { type GLTF, GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { validateAvatarRig } from "../rigContract";

async function parseGlbBuffer(buffer: ArrayBuffer): Promise<GLTF> {
  const loader = new GLTFLoader();
  return new Promise((resolvePromise, rejectPromise) => {
    loader.parse(
      buffer,
      "",
      (gltf) => resolvePromise(gltf),
      (err) => rejectPromise(err),
    );
  });
}

async function main(): Promise<void> {
  const targetArg = process.argv[2];
  if (!targetArg) {
    console.error("Usage: bun run validate:glb <path-to-avatar.glb>");
    process.exit(2);
  }

  const filePath = resolve(process.cwd(), targetArg);
  const fileBytes = await readFile(filePath);
  const arrayBuffer = fileBytes.buffer.slice(
    fileBytes.byteOffset,
    fileBytes.byteOffset + fileBytes.byteLength,
  );

  const gltf = await parseGlbBuffer(arrayBuffer);
  const report = validateAvatarRig(gltf.scene);

  console.log(`\nRig Contract Validation: ${filePath}`);
  console.log(`Status: ${report.valid ? "PASS" : "FAIL"}`);
  console.log(`Triangles: ${report.triangleCount}`);
  console.log(`Animations: ${gltf.animations.length}`);

  if (report.missingSubmeshes.length > 0) {
    console.error(
      `Missing submeshes (${report.missingSubmeshes.length}):`,
      report.missingSubmeshes,
    );
  }
  if (report.missingCoreBones.length > 0) {
    console.error(
      `Missing core bones (${report.missingCoreBones.length}):`,
      report.missingCoreBones,
    );
  }
  if (report.missingFingerBones.length > 0) {
    console.error(
      `Missing finger bones (${report.missingFingerBones.length}):`,
      report.missingFingerBones,
    );
  }
  if (report.forbiddenBonesFound.length > 0) {
    console.error("Forbidden VRM 1.0 thumb bones found:", report.forbiddenBonesFound);
  }
  if (report.missingBlendshapes.length > 0) {
    console.error(
      `Missing ARKit 52 blendshapes (${report.missingBlendshapes.length}):`,
      report.missingBlendshapes,
    );
  }
  if (report.warnings.length > 0) {
    console.warn("Warnings:");
    for (const warning of report.warnings) {
      console.warn(`  - ${warning}`);
    }
  }

  process.exit(report.valid ? 0 : 1);
}

main().catch((err: unknown) => {
  console.error("Failed to validate GLB:", err);
  process.exit(1);
});

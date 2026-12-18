export const CAMERA_PRESETS = {
  front: { position: [0, 1.45, 1.85] as const, target: [0, 1.35, 0] as const },
  angle45: { position: [1.2, 1.48, 1.4] as const, target: [0, 1.35, 0] as const },
  handsZoom: { position: [0, 1.25, 0.95] as const, target: [0, 1.2, 0.15] as const },
  faceZoom: { position: [0, 1.62, 0.65] as const, target: [0, 1.6, 0.05] as const },
  firstPersonRight: { position: [0.16, 1.62, -0.18] as const, target: [0, 1.25, 0.55] as const },
  firstPersonLeft: { position: [-0.16, 1.62, -0.18] as const, target: [0, 1.25, 0.55] as const },
} as const;

export type CameraPresetKey = keyof typeof CAMERA_PRESETS;

export const REQUIRED_AVATAR_SUBMESHES = ["head", "torso", "leftHand", "rightHand"] as const;

export const REQUIRED_THUMB_BONES = [
  "leftThumbMetacarpal",
  "leftThumbProximal",
  "leftThumbDistal",
  "rightThumbMetacarpal",
  "rightThumbProximal",
  "rightThumbDistal",
] as const;

export const CLAY_MATERIAL_DEFAULTS = {
  color: "#b8bcc4",
  roughness: 0.65,
  metalness: 0.05,
} as const;

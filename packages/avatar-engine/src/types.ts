export const CAMERA_PRESETS = {
  front: {
    label: "Frontal",
    position: [0, 1.44, 1.75] as const,
    target: [0, 1.36, 0.08] as const,
    hideHead: false,
  },
  angle45: {
    label: "45° Lateral",
    position: [1.18, 1.48, 1.36] as const,
    target: [0, 1.36, 0.08] as const,
    hideHead: false,
  },
  handsZoom: {
    label: "Zoom Mãos",
    position: [0.06, 1.32, 0.92] as const,
    target: [0.06, 1.32, 0.22] as const,
    hideHead: false,
  },
  faceZoom: {
    label: "Zoom Rosto (ENM)",
    position: [0, 1.62, 0.68] as const,
    target: [0, 1.6, 0.05] as const,
    hideHead: false,
  },
  firstPersonRight: {
    label: "1ª Pessoa (Destro)",
    position: [0.22, 1.76, -0.14] as const,
    target: [0.05, 1.36, 0.48] as const,
    hideHead: true,
  },
  firstPersonLeft: {
    label: "1ª Pessoa (Canhoto)",
    position: [-0.22, 1.76, -0.14] as const,
    target: [-0.05, 1.36, 0.48] as const,
    hideHead: true,
  },
} as const;

export type CameraPresetKey = keyof typeof CAMERA_PRESETS;

export const REQUIRED_AVATAR_SUBMESHES = ["head", "torso", "leftHand", "rightHand"] as const;
export type AvatarSubmeshName = (typeof REQUIRED_AVATAR_SUBMESHES)[number];

export const REQUIRED_THUMB_BONES = [
  "leftThumbMetacarpal",
  "leftThumbProximal",
  "leftThumbDistal",
  "rightThumbMetacarpal",
  "rightThumbProximal",
  "rightThumbDistal",
] as const;

export const CLAY_MATERIAL_DEFAULTS = {
  color: "#a8afb8",
  highlightColor: "#2563eb",
  roughness: 0.68,
  metalness: 0.04,
  rimIntensity: 0.22,
} as const;

export const PLAYBACK_SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];

export interface LoopRange {
  enabled: boolean;
  start: number;
  end: number;
}

export type DemoSignId = "OBRIGADO" | "OLA";

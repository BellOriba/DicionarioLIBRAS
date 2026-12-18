import type { Vec3Tuple } from "./trail";
import type { DemoSignId } from "./types";

export interface DemoSignPose {
  rightHandPos: Vec3Tuple;
  leftHandPos: Vec3Tuple;
  rightWristRoll: number;
  headNodRad: number;
}

export interface DemoSignDefinition {
  id: DemoSignId;
  gloss: string;
  labelPt: string;
  durationSec: number;
  locationLabel: string;
  handshapeLabel: string;
  samplePose: (timeSec: number) => DemoSignPose;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function sampleObrigado(timeSec: number): DemoSignPose {
  const duration = 1.8;
  const u = (((timeSec % duration) + duration) % duration) / duration;

  // Phase 1 (0 -> 0.25): Raise hand to forehead
  // Phase 2 (0.25 -> 0.72): Arc smoothly forward & downward (OBRIGADO motion)
  // Phase 3 (0.72 -> 1.0): Return smoothly to neutral signing space
  let x = 0.22;
  let y = 1.12;
  let z = 0.16;
  let roll = 0;
  let headNod = 0;

  if (u < 0.25) {
    const t = smoothstep(0, 0.25, u);
    x = lerp(0.22, 0.04, t);
    y = lerp(1.12, 1.62, t);
    z = lerp(0.16, 0.17, t);
    roll = lerp(0, -0.35, t);
    headNod = lerp(0, -0.05, t);
  } else if (u < 0.72) {
    const t = smoothstep(0.25, 0.72, u);
    const arcLift = Math.sin(t * Math.PI) * 0.06;
    x = lerp(0.04, 0.12, t);
    y = lerp(1.62, 1.32, t) + arcLift;
    z = lerp(0.17, 0.46, t);
    roll = lerp(-0.35, 0.25, t);
    headNod = Math.sin(t * Math.PI) * 0.16;
  } else {
    const t = smoothstep(0.72, 1.0, u);
    x = lerp(0.12, 0.22, t);
    y = lerp(1.32, 1.12, t);
    z = lerp(0.46, 0.16, t);
    roll = lerp(0.25, 0, t);
    headNod = 0;
  }

  return {
    rightHandPos: [x, y, z],
    leftHandPos: [-0.22, 1.06, 0.14],
    rightWristRoll: roll,
    headNodRad: headNod,
  };
}

function sampleOla(timeSec: number): DemoSignPose {
  const duration = 1.6;
  const u = (((timeSec % duration) + duration) % duration) / duration;

  const waveEnv =
    Math.sin(Math.min(1, u / 0.15) * (Math.PI / 2)) *
    Math.sin(Math.min(1, (1 - u) / 0.15) * (Math.PI / 2));
  const wave = Math.sin(u * Math.PI * 4) * waveEnv;

  return {
    rightHandPos: [0.3 + wave * 0.11, 1.54 + Math.abs(wave) * 0.03, 0.24],
    leftHandPos: [-0.22, 1.06, 0.14],
    rightWristRoll: wave * 0.45,
    headNodRad: wave * 0.04,
  };
}

export const DEMO_SIGNS: Record<DemoSignId, DemoSignDefinition> = {
  OBRIGADO: {
    id: "OBRIGADO",
    gloss: "OBRIGADO",
    labelPt: "Obrigado (teste de arco frontal + ENM aceno)",
    durationSec: 1.8,
    locationLabel: "Testa (hamforehead)",
    handshapeLabel: "CM B Plana (hamflathand)",
    samplePose: sampleObrigado,
  },
  OLA: {
    id: "OLA",
    gloss: "OLÁ",
    labelPt: "Olá (teste de oscilação lateral)",
    durationSec: 1.6,
    locationLabel: "Espaço neutro lateral",
    handshapeLabel: "CM 5 Aberta",
    samplePose: sampleOla,
  },
};

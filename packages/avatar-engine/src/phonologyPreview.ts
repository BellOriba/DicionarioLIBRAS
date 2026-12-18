import type { DemoSignPose } from "./demoSigns";

export interface PhonologyPreviewParams {
  gloss: string;
  locationPrimary: string;
  movementType: string;
  handedness: string;
  nmfTags: string[];
  durationSec?: number;
}

const LOCATION_ANCHOR_POS: Record<string, [number, number, number]> = {
  testa: [0.05, 1.63, 0.16],
  boca: [0.04, 1.54, 0.17],
  queixo: [0.04, 1.5, 0.17],
  peito: [0.05, 1.36, 0.18],
  espaco_neutro: [0.16, 1.3, 0.3],
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Synthesizes a deterministic, phonologically-grounded 3D preview trajectory
 * from database parameters (`location_primary`, `movement_type`, `handedness`, `nmf_tags`)
 * so every dictionary entry has an immediate 3D preview before final MoCap/VLibras clips.
 */
export function createPhonologyPreviewSampler(
  params: PhonologyPreviewParams,
): (timeSec: number) => DemoSignPose {
  const duration = params.durationSec ?? 1.6;
  const anchor = LOCATION_ANCHOR_POS[params.locationPrimary] ?? [0.16, 1.3, 0.3];
  const hasHeadNod = params.nmfTags.includes("aceno_cabeca");
  const isTwoSym = params.handedness === "two_sym";
  const isTwoAsym = params.handedness === "two_asym";

  return (timeSec: number): DemoSignPose => {
    const u = (((timeSec % duration) + duration) % duration) / duration;
    const activePhase = u < 0.2 ? smoothstep(0, 0.2, u) : u < 0.8 ? 1 : 1 - smoothstep(0.8, 1, u);
    const motionT = u < 0.2 ? 0 : u < 0.8 ? smoothstep(0.2, 0.8, u) : 1;

    let rx = lerp(0.22, anchor[0], activePhase);
    let ry = lerp(1.12, anchor[1], activePhase);
    let rz = lerp(0.16, anchor[2], activePhase);
    let roll = 0;

    if (params.movementType === "retilineo") {
      if (isTwoSym) {
        rx += motionT * 0.16 * activePhase;
      } else {
        rz += motionT * 0.24 * activePhase;
        ry -= motionT * 0.12 * activePhase;
      }
    } else if (params.movementType === "circular") {
      const angle = motionT * Math.PI * 2;
      rx += Math.cos(angle) * 0.08 * activePhase;
      ry += Math.sin(angle) * 0.08 * activePhase;
    } else if (params.movementType === "interno") {
      const pulse = Math.sin(motionT * Math.PI * 4) * activePhase;
      rz += Math.abs(pulse) * 0.035;
      roll = pulse * 0.35;
    }

    let lx = -0.22;
    let ly = 1.06;
    let lz = 0.14;

    if (isTwoSym) {
      lx = -rx;
      ly = ry;
      lz = rz;
    } else if (isTwoAsym) {
      lx = lerp(-0.22, -0.06, activePhase);
      ly = lerp(1.06, anchor[1] - 0.06, activePhase);
      lz = lerp(0.14, anchor[2] + motionT * 0.12 * activePhase, activePhase);
    }

    const headNodRad = hasHeadNod ? Math.sin(motionT * Math.PI) * 0.15 * activePhase : 0;

    return {
      rightHandPos: [rx, ry, rz],
      leftHandPos: [lx, ly, lz],
      rightWristRoll: roll,
      headNodRad,
    };
  };
}

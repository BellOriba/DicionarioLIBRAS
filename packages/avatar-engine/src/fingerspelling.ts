import type { Vec3Tuple } from "./trail";

export type FingerspellingLetter =
  | "A"
  | "B"
  | "C"
  | "Ç"
  | "D"
  | "E"
  | "F"
  | "G"
  | "H"
  | "I"
  | "J"
  | "K"
  | "L"
  | "M"
  | "N"
  | "O"
  | "P"
  | "Q"
  | "R"
  | "S"
  | "T"
  | "U"
  | "V"
  | "W"
  | "X"
  | "Y"
  | "Z";

export const DYNAMIC_FINGERSPELLING_LETTERS = new Set<FingerspellingLetter>([
  "H",
  "J",
  "K",
  "X",
  "Z",
  "Ç",
]);

export interface LetterSpec {
  letter: FingerspellingLetter;
  cmCode: string;
  isDynamic: boolean;
  /** Base wrist orientation `[rx, ry, rz]` in radians. */
  baseRotation: Vec3Tuple;
  /** Default segment duration in seconds at 1.0x speed. */
  durationSec: number;
  motionNotePt: string;
}

export const FINGERSPELLING_ALPHABET: Record<FingerspellingLetter, LetterSpec> = {
  A: {
    letter: "A",
    cmCode: "CM_01_A",
    isDynamic: false,
    baseRotation: [0, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (punho fechado, polegar lateral)",
  },
  B: {
    letter: "B",
    cmCode: "CM_11_B_PLANA",
    isDynamic: false,
    baseRotation: [0, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (mão plana, dedos unidos)",
  },
  C: {
    letter: "C",
    cmCode: "CM_64_C",
    isDynamic: false,
    baseRotation: [0, -0.55, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (mão em C vista de perfil)",
  },
  Ç: {
    letter: "Ç",
    cmCode: "CM_71_C_CEDILHA",
    isDynamic: true,
    baseRotation: [0, -0.55, 0],
    durationSec: 0.9,
    motionNotePt: "Micro-animação dinâmica: tremido lateral rápido da mão em C",
  },
  D: {
    letter: "D",
    cmCode: "CM_24_D",
    isDynamic: false,
    baseRotation: [0, -0.35, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (indicador estendido, anel com polegar)",
  },
  E: {
    letter: "E",
    cmCode: "CM_04_E",
    isDynamic: false,
    baseRotation: [0, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (dedos curvados sobre o polegar)",
  },
  F: {
    letter: "F",
    cmCode: "CM_56_F",
    isDynamic: false,
    baseRotation: [0, -0.3, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (polegar toca lateral do indicador)",
  },
  G: {
    letter: "G",
    cmCode: "CM_25_G",
    isDynamic: false,
    baseRotation: [0, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (indicador e polegar paralelos)",
  },
  H: {
    letter: "H",
    cmCode: "CM_40_H",
    isDynamic: true,
    baseRotation: [0, -0.45, 0],
    durationSec: 0.95,
    motionNotePt: "Micro-animação dinâmica: rotação de 180° do punho/antebraço",
  },
  I: {
    letter: "I",
    cmCode: "CM_29_I",
    isDynamic: false,
    baseRotation: [0, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (dedo mínimo estendido)",
  },
  J: {
    letter: "J",
    cmCode: "CM_29_I",
    isDynamic: true,
    baseRotation: [0, 0, 0],
    durationSec: 1.0,
    motionNotePt: "Micro-animação dinâmica: desenho da curva do J com o mínimo",
  },
  K: {
    letter: "K",
    cmCode: "CM_39_K",
    isDynamic: true,
    baseRotation: [0.25, -0.3, 0],
    durationSec: 0.9,
    motionNotePt: "Micro-animação dinâmica: impulso ascendente curto",
  },
  L: {
    letter: "L",
    cmCode: "CM_26_L",
    isDynamic: false,
    baseRotation: [0, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (indicador e polegar em L)",
  },
  M: {
    letter: "M",
    cmCode: "CM_52_M",
    isDynamic: false,
    baseRotation: [Math.PI - 0.12, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (dorso à frente, três dedos estendidos apontados para baixo)",
  },
  N: {
    letter: "N",
    cmCode: "CM_45_N_DEDOS",
    isDynamic: false,
    baseRotation: [Math.PI - 0.12, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (dorso à frente, dois dedos estendidos apontados para baixo)",
  },
  O: {
    letter: "O",
    cmCode: "CM_72_O",
    isDynamic: false,
    baseRotation: [0, -0.85, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (anel completo com todos os dedos fechando o círculo)",
  },
  P: {
    letter: "P",
    cmCode: "CM_39_K",
    isDynamic: false,
    baseRotation: [0, -0.35, -Math.PI / 2],
    durationSec: 0.65,
    motionNotePt: "Pose estática (CM K deitada na horizontal com polegar entre indicador e médio)",
  },
  Q: {
    letter: "Q",
    cmCode: "CM_25_G",
    isDynamic: false,
    baseRotation: [Math.PI - 0.12, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (dorso à frente, indicador apontado para baixo)",
  },
  R: {
    letter: "R",
    cmCode: "CM_38_R",
    isDynamic: false,
    baseRotation: [0, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (indicador e médio cruzados)",
  },
  S: {
    letter: "S",
    cmCode: "CM_02_S",
    isDynamic: false,
    baseRotation: [0, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (punho fechado, polegar sobre os dedos)",
  },
  T: {
    letter: "T",
    cmCode: "CM_03_T",
    isDynamic: false,
    baseRotation: [0, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (polegar entre indicador e médio)",
  },
  U: {
    letter: "U",
    cmCode: "CM_37_U",
    isDynamic: false,
    baseRotation: [0, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (indicador e médio unidos)",
  },
  V: {
    letter: "V",
    cmCode: "CM_36_V",
    isDynamic: false,
    baseRotation: [0, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (indicador e médio separados em V)",
  },
  W: {
    letter: "W",
    cmCode: "CM_51_W",
    isDynamic: false,
    baseRotation: [0, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (três dedos separados em W)",
  },
  X: {
    letter: "X",
    cmCode: "CM_27_X",
    isDynamic: true,
    baseRotation: [0, -Math.PI / 2, 0],
    durationSec: 0.9,
    motionNotePt: "Micro-animação dinâmica: mão de perfil com gancho puxando para trás",
  },
  Y: {
    letter: "Y",
    cmCode: "CM_30_Y",
    isDynamic: false,
    baseRotation: [0, 0, 0],
    durationSec: 0.65,
    motionNotePt: "Pose estática (polegar e mínimo estendidos)",
  },
  Z: {
    letter: "Z",
    cmCode: "CM_23_1_IND",
    isDynamic: true,
    baseRotation: [0, 0, 0],
    durationSec: 1.05,
    motionNotePt: "Micro-animação dinâmica: traçado em zigue-zague da letra Z",
  },
};

export interface FingerspellingSegment {
  index: number;
  char: FingerspellingLetter | " ";
  cmCode: string | null;
  isPause: boolean;
  isDynamic: boolean;
  /** True when this letter immediately repeats the previous letter (e.g. second R in CARRO). */
  isDoubleRepeat: boolean;
  startSec: number;
  endSec: number;
  motionNotePt: string;
}

export interface FingerspellingTimeline {
  normalizedText: string;
  segments: FingerspellingSegment[];
  durationSec: number;
}

export interface FingerspellingSample {
  segmentIndex: number;
  segment: FingerspellingSegment | null;
  cmCode: string | null;
  positionOffset: Vec3Tuple;
  rotationEuler: Vec3Tuple;
  localProgress: number;
}

const DOUBLE_LETTER_SHIFT_X = 0.068;

/**
 * Normalizes Portuguese text for LIBRAS fingerspelling:
 * preserves `Ç`, strips other diacritics (`Á/Ã/Â` -> `A`, etc.),
 * collapses spaces, and drops unsupported punctuation.
 */
export function normalizeFingerspellingInput(raw: string): string {
  const upper = raw.toUpperCase();
  let out = "";
  let prevWasSpace = true;

  for (const ch of upper) {
    if (ch === "Ç") {
      out += "Ç";
      prevWasSpace = false;
      continue;
    }
    const base = ch.normalize("NFD").replace(/\p{Diacritic}/gu, "");
    if (base.length === 1 && base >= "A" && base <= "Z") {
      out += base;
      prevWasSpace = false;
    } else if (/\s/.test(ch) && !prevWasSpace) {
      out += " ";
      prevWasSpace = true;
    }
  }

  return out.trim();
}

export function compileFingerspellingTimeline(rawText: string): FingerspellingTimeline {
  const normalizedText = normalizeFingerspellingInput(rawText);
  const segments: FingerspellingSegment[] = [];
  let cursor = 0;
  let prevLetter: FingerspellingLetter | null = null;

  for (const ch of normalizedText) {
    if (ch === " ") {
      const pauseDur = 0.42;
      segments.push({
        index: segments.length,
        char: " ",
        cmCode: null,
        isPause: true,
        isDynamic: false,
        isDoubleRepeat: false,
        startSec: cursor,
        endSec: cursor + pauseDur,
        motionNotePt: "Pausa entre palavras",
      });
      cursor += pauseDur;
      prevLetter = null;
      continue;
    }

    const letter = ch as FingerspellingLetter;
    const spec = FINGERSPELLING_ALPHABET[letter];
    const isDoubleRepeat = prevLetter === letter;
    const dur = isDoubleRepeat ? spec.durationSec * 1.08 : spec.durationSec;

    segments.push({
      index: segments.length,
      char: letter,
      cmCode: spec.cmCode,
      isPause: false,
      isDynamic: spec.isDynamic,
      isDoubleRepeat,
      startSec: cursor,
      endSec: cursor + dur,
      motionNotePt: isDoubleRepeat
        ? `${spec.motionNotePt} + deslocamento lateral (letra dobrada)`
        : spec.motionNotePt,
    });

    cursor += dur;
    prevLetter = letter;
  }

  return {
    normalizedText,
    segments,
    durationSec: Math.max(0.01, cursor),
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smooth(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Evaluates the exact 3D offset and wrist rotation for any timestamp `timeSec`
 * along a compiled hybrid fingerspelling timeline (21 static + 6 dynamic + double-letter shift).
 */
export function sampleFingerspellingFrame(
  timeline: FingerspellingTimeline,
  timeSec: number,
): FingerspellingSample {
  if (timeline.segments.length === 0) {
    return {
      segmentIndex: -1,
      segment: null,
      cmCode: null,
      positionOffset: [0, 0, 0],
      rotationEuler: [0, 0, 0],
      localProgress: 0,
    };
  }

  const clampedTime = Math.max(0, Math.min(timeline.durationSec - 1e-4, timeSec));
  let active = timeline.segments[timeline.segments.length - 1];
  for (const seg of timeline.segments) {
    if (clampedTime >= seg.startSec && clampedTime < seg.endSec) {
      active = seg;
      break;
    }
  }

  if (!active || active.isPause) {
    return {
      segmentIndex: active?.index ?? -1,
      segment: active ?? null,
      cmCode: null,
      positionOffset: [0, -0.02, 0],
      rotationEuler: [0, 0, 0],
      localProgress: 0,
    };
  }

  const u = clamp01(
    (clampedTime - active.startSec) / Math.max(0.01, active.endSec - active.startSec),
  );
  const spec = FINGERSPELLING_ALPHABET[active.char as FingerspellingLetter];

  let dx = active.isDoubleRepeat ? DOUBLE_LETTER_SHIFT_X * smooth(u / 0.35) : 0;
  let dy = active.isDoubleRepeat ? Math.sin(clamp01(u / 0.35) * Math.PI) * 0.018 : 0;
  let dz = 0;

  let [rx, ry, rz] = spec.baseRotation;

  // 6 Intrinsic Dynamic Micro-Animations: H, J, K, X, Z, Ç
  switch (active.char) {
    case "H": {
      // 180-degree forearm/wrist pronation-supination twist
      const twist = smooth((u - 0.12) / 0.76);
      ry += twist * Math.PI;
      break;
    }
    case "J": {
      // Smooth downward + curved hook J trajectory
      const p = smooth((u - 0.08) / 0.82);
      if (p < 0.55) {
        const t = p / 0.55;
        dy -= t * 0.085;
      } else {
        const t = (p - 0.55) / 0.45;
        const angle = t * Math.PI;
        dx -= (1 - Math.cos(angle)) * 0.032;
        dy -= 0.085 - Math.sin(angle) * 0.022 + (1 - Math.cos(angle)) * 0.012;
        ry -= t * 0.55;
      }
      break;
    }
    case "K": {
      // Crisp upward impulse flick
      const lift = Math.sin(smooth((u - 0.1) / 0.75) * Math.PI);
      dy += lift * 0.075;
      rx -= lift * 0.25;
      break;
    }
    case "X": {
      // Short backward pull toward signer
      const pull = Math.sin(smooth((u - 0.12) / 0.76) * Math.PI);
      dz -= pull * 0.075;
      break;
    }
    case "Z": {
      // 3-segment Z zig-zag path (top-left -> top-right -> bottom-left -> bottom-right)
      const p = clamp01((u - 0.06) / 0.88);
      if (p < 1 / 3) {
        const t = p * 3;
        dx += -0.055 + t * 0.11;
        dy += 0.045;
      } else if (p < 2 / 3) {
        const t = (p - 1 / 3) * 3;
        dx += 0.055 - t * 0.11;
        dy += 0.045 - t * 0.09;
      } else {
        const t = (p - 2 / 3) * 3;
        dx += -0.055 + t * 0.11;
        dy -= 0.045;
      }
      break;
    }
    case "Ç": {
      // Rapid horizontal wrist shake / tremor
      const env = Math.sin(u * Math.PI);
      const tremor = Math.sin(u * Math.PI * 8) * env;
      rz += tremor * 0.26;
      dx += tremor * 0.015;
      break;
    }
    default:
      break;
  }

  return {
    segmentIndex: active.index,
    segment: active,
    cmCode: active.cmCode,
    positionOffset: [dx, dy, dz],
    rotationEuler: [rx, ry, rz],
    localProgress: u,
  };
}

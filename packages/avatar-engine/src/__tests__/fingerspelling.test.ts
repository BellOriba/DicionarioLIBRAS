import { describe, expect, test } from "bun:test";
import {
  DYNAMIC_FINGERSPELLING_LETTERS,
  FINGERSPELLING_ALPHABET,
  compileFingerspellingTimeline,
  normalizeFingerspellingInput,
  sampleFingerspellingFrame,
} from "../fingerspelling";

describe("hybrid fingerspelling engine", () => {
  test("covers 27 LIBRAS letters: exactly 21 static + 6 dynamic (H, J, K, X, Z, Ç)", () => {
    const entries = Object.values(FINGERSPELLING_ALPHABET);
    expect(entries.length).toBe(27);

    const dynamicLetters = entries.filter((e) => e.isDynamic).map((e) => e.letter);
    const staticLetters = entries.filter((e) => !e.isDynamic).map((e) => e.letter);

    expect(dynamicLetters.length).toBe(6);
    expect(staticLetters.length).toBe(21);
    for (const letter of dynamicLetters) {
      expect(DYNAMIC_FINGERSPELLING_LETTERS.has(letter)).toBe(true);
    }
  });

  test("normalizes Portuguese diacritics while preserving Ç", () => {
    expect(normalizeFingerspellingInput("Coração, ação e pão!")).toBe("CORAÇAO AÇAO E PAO");
    expect(normalizeFingerspellingInput("  olá   mundo  ")).toBe("OLA MUNDO");
  });

  test("applies lateral displacement rule on doubled letters (RR, SS)", () => {
    const timeline = compileFingerspellingTimeline("CARRO");
    expect(timeline.segments.length).toBe(5);
    expect(timeline.segments[2]?.char).toBe("R");
    expect(timeline.segments[2]?.isDoubleRepeat).toBe(false);
    expect(timeline.segments[3]?.char).toBe("R");
    expect(timeline.segments[3]?.isDoubleRepeat).toBe(true);

    const seg = timeline.segments[3];
    expect(seg).toBeDefined();
    if (seg) {
      const midTime = (seg.startSec + seg.endSec) * 0.5;
      const sample = sampleFingerspellingFrame(timeline, midTime);
      expect(sample.positionOffset[0]).toBeGreaterThan(0.05);
    }
  });

  test("samples distinct trajectories for dynamic letters Z and H", () => {
    const tlZ = compileFingerspellingTimeline("Z");
    const early = sampleFingerspellingFrame(tlZ, 0.15);
    const mid = sampleFingerspellingFrame(tlZ, 0.5);
    expect(early.positionOffset[0]).not.toBeCloseTo(mid.positionOffset[0], 2);

    const tlH = compileFingerspellingTimeline("H");
    const hStart = sampleFingerspellingFrame(tlH, 0.05);
    const hEnd = sampleFingerspellingFrame(tlH, 0.88);
    expect(Math.abs(hEnd.rotationEuler[1] - hStart.rotationEuler[1])).toBeGreaterThan(2.5);
  });
});

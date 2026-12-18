export type Vec3Tuple = [number, number, number];

/**
 * Deterministically samples a 3D motion trail over the time window
 * `[max(0, currentTime - windowSec), currentTime]`.
 *
 * Unlike frame-buffered <Trail> components, this remains 100% stable across
 * pause, scrubbing, playback speed changes (0.25x-1.5x), and A-B looping.
 */
export function sampleDeterministicTrail(
  sampleAtTime: (timeSec: number) => Vec3Tuple,
  currentTimeSec: number,
  windowSec = 0.55,
  sampleCount = 28,
): Vec3Tuple[] {
  const clampedCount = Math.max(2, sampleCount);
  const startTime = Math.max(0, currentTimeSec - windowSec);
  const span = currentTimeSec - startTime;

  const points: Vec3Tuple[] = [];
  for (let i = 0; i < clampedCount; i += 1) {
    const ratio = i / (clampedCount - 1);
    const t = startTime + span * ratio;
    points.push(sampleAtTime(t));
  }

  return points;
}

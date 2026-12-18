import * as THREE from "three";

export interface TwoBoneIKResult {
  elbowPosition: THREE.Vector3;
  handPosition: THREE.Vector3;
}

const EPSILON = 1e-5;

/**
 * Analytical 2-Bone IK solver with an explicit elbow pole target.
 * Avoids unnatural elbow flips common in generic CCDIK solvers.
 */
export function solveTwoBoneIK(
  shoulderPos: THREE.Vector3,
  targetPos: THREE.Vector3,
  polePos: THREE.Vector3,
  upperArmLength: number,
  lowerArmLength: number,
): TwoBoneIKResult {
  const toTarget = new THREE.Vector3().subVectors(targetPos, shoulderPos);
  const rawDist = toTarget.length();
  const minDist = Math.abs(upperArmLength - lowerArmLength) + EPSILON;
  const maxDist = upperArmLength + lowerArmLength - EPSILON;
  const dist = THREE.MathUtils.clamp(rawDist, minDist, maxDist);

  const dir =
    rawDist > EPSILON ? toTarget.clone().divideScalar(rawDist) : new THREE.Vector3(0, -1, 0);

  const handPosition = shoulderPos.clone().addScaledVector(dir, dist);

  // Law of cosines for the shoulder-elbow angle
  const cosAngle = THREE.MathUtils.clamp(
    (upperArmLength * upperArmLength + dist * dist - lowerArmLength * lowerArmLength) /
      (2 * upperArmLength * dist),
    -1,
    1,
  );
  const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));

  // Project pole direction onto the plane perpendicular to shoulder->target
  const toPole = new THREE.Vector3().subVectors(polePos, shoulderPos);
  const poleProjected = toPole.sub(dir.clone().multiplyScalar(toPole.dot(dir)));
  if (poleProjected.lengthSq() < EPSILON) {
    poleProjected.set(0, -1, -0.5);
    poleProjected.sub(dir.clone().multiplyScalar(poleProjected.dot(dir)));
  }
  poleProjected.normalize();

  const elbowPosition = shoulderPos
    .clone()
    .addScaledVector(dir, upperArmLength * cosAngle)
    .addScaledVector(poleProjected, upperArmLength * sinAngle);

  return { elbowPosition, handPosition };
}

/**
 * Extracts a fractional forearm twist angle (pronation/supination) around the
 * local bone axis so `lowerArmTwist` can be driven smoothly in `useFrame`
 * without candy-wrapper skinning artifacts.
 */
export function computeLowerArmTwist(
  wristLocalQuaternion: THREE.Quaternion,
  twistAxis: THREE.Vector3 = new THREE.Vector3(0, 1, 0),
  weight = 0.5,
): THREE.Quaternion {
  const axis = twistAxis.clone().normalize();
  const proj =
    wristLocalQuaternion.x * axis.x +
    wristLocalQuaternion.y * axis.y +
    wristLocalQuaternion.z * axis.z;

  const twist = new THREE.Quaternion(
    axis.x * proj,
    axis.y * proj,
    axis.z * proj,
    wristLocalQuaternion.w,
  );

  if (twist.lengthSq() < EPSILON) {
    return new THREE.Quaternion();
  }
  twist.normalize();

  return new THREE.Quaternion().slerpQuaternions(new THREE.Quaternion(), twist, weight);
}

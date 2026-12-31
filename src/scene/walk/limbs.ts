// Arms and legs of two bones, worked out from where they begin and where they must end (phase 33, D39): for the QA inspector
// (pose.ts) and the tour guides (../guide/guidePose.ts, phase 35). Limbs are modelled hanging down (−y), their front to −z.
import * as THREE from 'three';

const TAU = 2 * Math.PI;
const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _basis = new THREE.Matrix4();

/** The turn that points a limb (modelled hanging down, −y) along `along`, with its front (−z) toward `front`. */
export function limbTurn(along: THREE.Vector3, front: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  _y.copy(along).negate();
  _z.copy(front).negate().addScaledVector(_y, front.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  return out.setFromRotationMatrix(_basis.makeBasis(_x, _y, _z));
}

/** The turn that lays a hand (modelled hanging, fingers −y) along `fingers`, its own +x toward `side`. */
export function handTurn(fingers: THREE.Vector3, side: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  _y.copy(fingers).negate();
  _x.copy(side).addScaledVector(_y, -side.dot(_y)).normalize();
  _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_basis.makeBasis(_x, _y, _z));
}

const _to = new THREE.Vector3();
const _bend = new THREE.Vector3();
const _mid = new THREE.Vector3();

/**
 * A limb of two bones from `root` to `end`, its middle joint bent toward `pole`: writes both bones' directions.
 * Out of reach, it points there stretched out.
 */
export function solveLimb(root: THREE.Vector3, end: THREE.Vector3, pole: THREE.Vector3, firstM: number, secondM: number, first: THREE.Vector3, second: THREE.Vector3): void {
  _to.subVectors(end, root);
  const reachM = clamp(_to.length(), Math.abs(firstM - secondM) + 0.01, (firstM + secondM) * 0.9992);
  _to.normalize();
  _bend.copy(pole).addScaledVector(_to, -pole.dot(_to)).normalize();
  const cos = clamp((firstM * firstM + reachM * reachM - secondM * secondM) / (2 * firstM * reachM), -1, 1);
  first.copy(_to).multiplyScalar(cos).addScaledVector(_bend, Math.sqrt(1 - cos * cos));
  _mid.copy(first).multiplyScalar(firstM);
  second.copy(_to).multiplyScalar(reachM).sub(_mid).normalize();
}

/** The three joints of an arm, each with its turn from its parent. */
export interface ArmTurns {
  arm: THREE.Quaternion;
  fore: THREE.Quaternion;
  hand: THREE.Quaternion;
}

const _bone = new THREE.Quaternion();
const _other = new THREE.Quaternion();
const _inverse = new THREE.Quaternion();
const _twist = new THREE.Quaternion();
const _root = new THREE.Vector3();
const _upper = new THREE.Vector3();
const _lower = new THREE.Vector3();
const _front = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/**
 * Puts a wrist at `wristM` (in the chest's axes, from its shoulder), the elbow bent toward `pole` and the hand turned as
 * `hand` says, and blends it into what the arm does: `share` 0 leaves it, 1 takes it all.
 */
export function reachTo(arm: ArmTurns, share: number, wristM: THREE.Vector3, pole: THREE.Vector3, hand: THREE.Quaternion, upperArmM: number, forearmM: number): void {
  if (share <= 0) return;
  solveLimb(_root.set(0, 0, 0), wristM, pole, upperArmM, forearmM, _upper, _lower);
  _front.copy(pole).negate();
  limbTurn(_upper, _front, _bone);
  limbTurn(_lower, _front, _other);
  // The wrist's turn is shared out along the forearm, as the two bones in it do.
  _inverse.copy(_other).invert().multiply(hand);
  const twist = 2 * Math.atan2(_inverse.y, _inverse.w);
  _other.multiply(_twist.setFromAxisAngle(_up, (twist - TAU * Math.round(twist / TAU)) / 2));
  arm.arm.slerp(_bone, share);
  arm.fore.slerp(_inverse.copy(_bone).invert().multiply(_other), share);
  arm.hand.slerp(_inverse.copy(_other).invert().multiply(hand), share);
}

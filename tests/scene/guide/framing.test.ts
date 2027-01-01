// Where the camera stands and looks beside the guide (phase 35, D46), against three.js's own camera: the point just over the cap comes
// out where in the picture it was asked for, whatever a card covers and however narrow the window is.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { capFor, distanceFor, fovFor, frameGuide, OVER_CAP_M, wrapRad, type CameraPose, type Framing, type Lens } from '../../../src/scene/guide/framing';

const FLOOR_M = 0.04;
const lensFor = (aspect: number, covered: Partial<Lens> = {}): Lens => ({ tanHalfHeight: Math.tan(THREE.MathUtils.degToRad(fovFor(aspect) / 2)), aspect, leftFrac: -1, rightFrac: 1, topFrac: 1, bottomFrac: -1, ...covered });
const view = (over: Partial<Framing> = {}): Framing => ({ bearingRad: 0.7, distanceM: 2.9, heightM: 1.4, acrossFrac: 0.46, capFrac: 0.62, ...over });

/** The point just over the cap as a camera at that pose sees it, from −1 to 1 across and up. */
function seenAt(pose: CameraPose, xM: number, zM: number, aspect: number): THREE.Vector3 {
  const camera = new THREE.PerspectiveCamera(fovFor(aspect), aspect, 0.1, 100);
  camera.position.set(pose.xM, pose.yM, pose.zM);
  camera.rotation.set(pose.pitchRad, -pose.yawRad, 0, 'YXZ');
  camera.updateMatrixWorld();
  return new THREE.Vector3(xM, FLOOR_M + OVER_CAP_M, zM).project(camera);
}
const frame = (framing: Framing, lens: Lens, xM = 12, zM = -7): CameraPose => frameGuide({ xM: 0, yM: 0, zM: 0, yawRad: 0, pitchRad: 0 }, xM, zM, FLOOR_M, framing, lens);

describe('the camera beside the guide', () => {
  it.each([
    ['at the right of a wide view', view(), lensFor(1.9)],
    ['at the left, low, for a tall machine', view({ acrossFrac: -0.46, capFrac: 0.1 }), lensFor(1.3)],
    ['from above', view({ heightM: 1.9 }), lensFor(1.3)],
    ['in what a card at the foot leaves free', view(), lensFor(1.3, { bottomFrac: -0.5 })],
    ['beside a panel and under a bar', view({ bearingRad: -2.4 }), lensFor(1.78, { rightFrac: 0.45, topFrac: 0.84, bottomFrac: -0.6 })],
    ['on a phone held upright', view({ distanceM: 5.8, acrossFrac: -0.3 }), lensFor(0.46, { bottomFrac: -0.4 })],
  ])('puts the guide where in the picture it is asked for: %s', (_name, framing, lens) => {
    const seen = seenAt(frame(framing, lens), 12, -7, lens.aspect);
    const middle = (low: number, high: number, frac: number): number => (low + high) / 2 + (frac * (high - low)) / 2;
    expect(seen.x).toBeCloseTo(middle(lens.leftFrac, lens.rightFrac, framing.acrossFrac), 6);
    expect(seen.y).toBeCloseTo(middle(lens.bottomFrac, lens.topFrac, framing.capFrac), 6);
  });

  it('stands on the side and at the height that were asked for', () => {
    // A bearing of 90° is east of the guide (+x), looking west; 180° south (+z), looking north.
    const east = frame(view({ bearingRad: Math.PI / 2, acrossFrac: 0 }), lensFor(1.5), 0, 0);
    expect([east.xM, east.yM, east.zM].map((m) => Math.round(m * 1000) / 1000 + 0)).toEqual([2.9, 1.44, 0]);
    expect(wrapRad(east.yawRad - (3 * Math.PI) / 2)).toBeCloseTo(0, 6);
    const south = frame(view({ bearingRad: Math.PI, acrossFrac: 0 }), lensFor(1.5), 0, 0);
    expect(south.zM).toBeCloseTo(2.9, 6);
    expect(wrapRad(south.yawRad)).toBeCloseTo(0, 6);
  });

  it('goes further back in a narrow window, as far as there is room and at most twice', () => {
    expect(distanceFor(2.9, 5.9, 1.9)).toBe(2.9);
    expect(distanceFor(2.9, 5.9, 1.25)).toBe(2.9);
    expect(distanceFor(2.9, 5.9, 1)).toBeCloseTo(2.9 * 1.25, 6);
    expect(distanceFor(2.9, 5.9, 0.5)).toBe(5.8);
    expect(distanceFor(2.9, 3.6, 0.5)).toBe(3.6);
    expect(distanceFor(2.9, 1, 0.5)).toBe(2.9); // never nearer than the place was made for
  });

  it('takes a wider lens in a narrow window, up to a bound: the machine is in the picture beside the guide', () => {
    const acrossDeg = (aspect: number): number => THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fovFor(aspect) / 2)) * aspect));
    expect([1.9, 1.25, 1, 0.75].map(fovFor)).toEqual([46, 46, 46, 46]);
    expect(acrossDeg(0.56)).toBeCloseTo(32, 6); // 360 × 640
    expect(acrossDeg(390 / 844)).toBeGreaterThan(31.9);
    expect(fovFor(0.3)).toBe(64);
  });

  it('has the guide near the middle of an upright window, not at its top over bare floor', () => {
    expect(capFor(0.62, 1.78)).toBe(0.62);
    expect(capFor(0.62, 390 / 844)).toBeLessThan(0.3);
    expect(capFor(-0.4, 390 / 844)).toBe(-0.4); // beside a tall machine they stand low already
  });
});

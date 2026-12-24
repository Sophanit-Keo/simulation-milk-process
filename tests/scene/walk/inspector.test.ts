// How the QA inspector moves (phase 33, D39): the feet stay where they are set down, the legs reach the floor, the hands
// hold what they hold. Measured on the skinned body itself, as the view shows it.
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { createInspector, type Inspector, type InspectorInput } from '../../../src/scene/walk/inspector';
import { footAt, runShare, stanceShare, strideM, type FootAt } from '../../../src/scene/walk/pose';
import { ANKLE_M, EYE_M, type JointName } from '../../../src/scene/walk/skeleton';
import { RUN_MPS, WALK_MPS } from '../../../src/scene/walk/walker';

const DT_S = 1 / 60;
const { abs, max, min } = Math;

let inspector: Inspector | undefined;
let bones: Record<string, THREE.Object3D>;
let input: InspectorInput;
afterEach(() => {
  inspector?.dispose();
  inspector = undefined;
});

function enter(): Inspector {
  const made = createInspector();
  inspector = made;
  bones = {};
  made.object.traverse((node) => {
    if (node instanceof THREE.Bone) bones[node.name] = node;
  });
  input = { xM: 0, zM: 0, headingRad: 0, speedMps: 0, lookYawRad: 0, lookPitchRad: 0, hands: 'rest', sample: null };
  return made;
}
/** Goes north (−z) at the input's speed for `seconds`, as walkMode.ts moves them. */
function go(who: Inspector, seconds: number, each?: () => void): void {
  for (let i = 0; i < Math.round(seconds / DT_S); i++) {
    input.zM -= input.speedMps * DT_S;
    who.update(DT_S, input);
    who.object.updateMatrixWorld(true);
    each?.();
  }
}
/** Where a joint is, over the floor their soles stand on. */
const at = (joint: JointName): THREE.Vector3 => {
  const point = new THREE.Vector3().setFromMatrixPosition(bones[joint].matrixWorld);
  point.y -= inspector?.object.position.y ?? 0;
  return point;
};

describe('the stride', () => {
  it('grows with the speed, and its rate stays a person’s (H148)', () => {
    // 100 to 130 steps a minute walking, 150 to 190 running; a stride is two steps.
    const stepsPerMin = (mps: number): number => (2 * 60 * mps) / strideM(mps);
    expect(strideM(WALK_MPS)).toBeCloseTo(1.5, 3);
    expect(stepsPerMin(WALK_MPS)).toBeCloseTo(120, 1);
    expect(strideM(RUN_MPS)).toBeCloseTo(2.512, 3);
    expect(stepsPerMin(RUN_MPS)).toBeCloseTo(181.5, 1);
    expect(stepsPerMin(WALK_MPS)).toBeGreaterThan(100);
    expect(stepsPerMin(WALK_MPS)).toBeLessThan(130);
    expect(stepsPerMin(RUN_MPS)).toBeGreaterThan(150);
    expect(stepsPerMin(RUN_MPS)).toBeLessThan(190);
    expect(runShare(WALK_MPS)).toBe(0);
    expect(runShare(RUN_MPS)).toBe(1);
  });

  it('has both feet down at times when walking, and neither when running', () => {
    const down = (phase: number, run: number, lengthM: number): boolean =>
      footAt(phase % 1, lengthM, run, { aheadM: 0, ankleM: 0, slopeRad: 0, toeRad: 0, down: true }).down;
    const both = { walk: 0, run: 0 };
    const none = { walk: 0, run: 0 };
    for (let phase = 0; phase < 1; phase += 0.01) {
      for (const [gait, run, lengthM] of [['walk', 0, 1.5], ['run', 1, 2.5]] as const) {
        const feet = Number(down(phase, run, lengthM)) + Number(down(phase + 0.5, run, lengthM));
        if (feet === 2) both[gait]++;
        if (feet === 0) none[gait]++;
      }
    }
    expect(both.walk).toBeGreaterThan(15);
    expect(none.walk).toBe(0);
    expect(both.run).toBe(0);
    expect(none.run).toBeGreaterThan(15);
    expect(stanceShare(0)).toBeGreaterThan(0.5);
  });

  it('moves a foot without a jump, all the way round', () => {
    for (const [run, lengthM] of [[0, 1.5], [1, 2.5]] as const) {
      const foot = (phase: number): FootAt => footAt(((phase % 1) + 1) % 1, lengthM, run, { aheadM: 0, ankleM: 0, slopeRad: 0, toeRad: 0, down: true });
      for (let phase = 0; phase < 1; phase += 0.005) {
        const a = foot(phase);
        const b = foot(phase + 0.005);
        expect(abs(b.aheadM - a.aheadM), `at ${phase.toFixed(3)}`).toBeLessThan(0.05);
        expect(abs(b.ankleM - a.ankleM), `at ${phase.toFixed(3)}`).toBeLessThan(0.03);
      }
    }
  });
});

describe('the body on the floor', () => {
  // The part of the foot that bears: the heel first, then the whole sole, then the ball, wherever each is lowest.
  for (const [gait, mps, slipM] of [['walking', WALK_MPS, 0.02], ['running', RUN_MPS, 0.03]] as const) {
    it(`a foot that bears stays where it is set down, ${gait}`, () => {
      const who = enter();
      input.speedMps = mps;
      go(who, 1.5);
      const lengthM = strideM(mps);
      const run = runShare(mps);
      let ballM = NaN;
      let worstM = 0;
      let frames = 0;
      go(who, 3, () => {
        const phase = who.debugState().phase;
        // The middle of the stance: the sole flat, or rolling over the ball, whose joint does not move then.
        const share = phase / stanceShare(run);
        const flat = share > 0.2 && share < 0.95;
        const { z } = at('toeL');
        if (!flat) {
          ballM = NaN;
          return;
        }
        if (Number.isNaN(ballM)) ballM = z;
        worstM = max(worstM, abs(z - ballM));
        frames++;
      });
      expect(frames).toBeGreaterThan(30);
      expect(worstM).toBeLessThan(slipM);
      expect(lengthM).toBeGreaterThan(1);
    });

    it(`neither foot goes into the floor, nor off the legs, ${gait}`, () => {
      const who = enter();
      input.speedMps = mps;
      go(who, 1);
      go(who, 2, () => {
        for (const side of ['L', 'R'] as const) {
          expect(at(`toe${side}`).y).toBeGreaterThan(0.005);
          expect(at(`foot${side}`).y).toBeGreaterThan(ANKLE_M - 0.03);
          // The bones keep their lengths, so a foot the leg cannot reach would hang over the floor in the stance.
          expect(at(`thigh${side}`).distanceTo(at(`foot${side}`))).toBeLessThan(0.4125 + 0.4035);
        }
        // One of them bears, walking: the lower ankle is never higher than a rolling foot's.
        if (mps === WALK_MPS) expect(min(at('footL').y, at('footR').y)).toBeLessThan(ANKLE_M + 0.09);
      });
    });
  }

  it('they step back as they step forward, the stride run the other way', () => {
    const who = enter();
    input.speedMps = -1;
    go(who, 1);
    let before = who.debugState().phase;
    let backM = 0;
    go(who, 1, () => {
      const { phase } = who.debugState();
      const step = phase - before;
      backM += step > 0.5 ? step - 1 : step < -0.5 ? step + 1 : step;
      before = phase;
    });
    expect(backM * strideM(1)).toBeCloseTo(-1, 1);
  });

  it('they come to rest on both feet, at their full height', () => {
    const who = enter();
    input.speedMps = RUN_MPS;
    go(who, 1);
    input.speedMps = 0;
    go(who, 1.5);
    expect(who.debugState().strideFrac).toBeLessThan(0.01);
    for (const foot of ['footL', 'footR'] as const) expect(at(foot).y).toBeCloseTo(ANKLE_M, 2);
    expect(who.eyeM(new THREE.Vector3()).y - who.object.position.y).toBeCloseTo(EYE_M, 1);
  });
});

describe('the hands', () => {
  it('hold a sample up beside the face, where the viewer behind them sees it', () => {
    const who = enter();
    go(who, 0.5);
    expect(at('handR').y).toBeLessThan(1);
    input.hands = 'sample';
    input.sample = 'can';
    go(who, 1.5);
    const hand = at('handR');
    expect(hand.y).toBeGreaterThan(1.4);
    expect(hand.y).toBeLessThan(1.7);
    expect(hand.x).toBeGreaterThan(0.2);
    expect(hand.z).toBeLessThan(-0.2);
    expect(who.debugState().sample).toBe('can');
    const held = bones.handR.children.filter((child) => child instanceof THREE.Mesh && child.visible);
    expect(held).toHaveLength(1);
    // Another sample takes its place, and then there is none.
    input.sample = 'pack';
    go(who, 0.1);
    expect(bones.handR.children.filter((child) => child instanceof THREE.Mesh && child.visible)).toHaveLength(1);
    input.hands = 'rest';
    input.sample = null;
    go(who, 1.5);
    expect(bones.handR.children.some((child) => child instanceof THREE.Mesh && child.visible)).toBe(false);
    expect(at('handR').y).toBeLessThan(1);
  });

  it('write on the tablet in front of the chest', () => {
    const who = enter();
    input.hands = 'tablet';
    go(who, 2);
    for (const hand of ['handL', 'handR'] as const) {
      expect(at(hand).y).toBeGreaterThan(0.95);
      expect(at(hand).y).toBeLessThan(1.45);
      expect(at(hand).z).toBeLessThan(-0.12);
    }
    expect(at('handL').distanceTo(at('handR'))).toBeLessThan(0.45);
  });

  it('the head turns to what they look at, less than an owl’s', () => {
    const who = enter();
    input.lookYawRad = 0.8;
    go(who, 1.5);
    const facing = new THREE.Vector3(0, 0, -1).applyQuaternion(bones.head.getWorldQuaternion(new THREE.Quaternion()));
    expect(Math.atan2(facing.x, -facing.z)).toBeCloseTo(0.8, 0);
    input.lookYawRad = 3;
    go(who, 1.5);
    facing.set(0, 0, -1).applyQuaternion(bones.head.getWorldQuaternion(new THREE.Quaternion()));
    expect(Math.atan2(facing.x, -facing.z)).toBeLessThan(1.3);
  });
});

describe('what they cost to draw', () => {
  it('is one skinned mesh of a few thousand triangles, and one more for a sample', () => {
    const who = enter();
    const meshes: THREE.Mesh[] = [];
    who.object.traverse((node) => {
      if (node instanceof THREE.Mesh) meshes.push(node);
    });
    expect(meshes).toHaveLength(1);
    const { index, attributes } = meshes[0].geometry;
    const triangles = (index ? index.count : attributes.position.count) / 3;
    expect(triangles).toBeGreaterThan(2000);
    expect(triangles).toBeLessThan(12_000);
    // 1.76 m from the floor to the top of the hair net, which a rapid door must clear (H149).
    meshes[0].geometry.computeBoundingBox();
    expect(meshes[0].geometry.boundingBox?.max.y).toBeCloseTo(1.764, 3);
  });
});

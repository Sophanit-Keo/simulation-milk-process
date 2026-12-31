// How Dara looks and moves (phase 35, D45): a boy's size, feet that stay where they are set down, the sampeah with his palms
// together, an open hand towards what he shows, a mouth that moves with his voice. Measured on the skinned body itself.
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { createBoy, type Boy, type BoyInput } from '../../../src/scene/guide/boy';
import { BOY_EYES_M, BOY_SCALE, CAP_TOP_M, CHIN_M, HEAD_SCALE, MOUTH_OPEN_M, type BoyJoint } from '../../../src/scene/guide/boySkeleton';
import { FLOOR_TOP_M } from '../../../src/scene/walk/inspector';
import { footAt, stanceShare, strideM } from '../../../src/scene/walk/pose';
import { ANKLE_M } from '../../../src/scene/walk/skeleton';

const DT_S = 1 / 60;
/** As guideMode.ts has him walk. */
const WALK_MPS = 1.35;

let boy: Boy | undefined;
let bones: Record<string, THREE.Object3D>;
let input: BoyInput;
afterEach(() => {
  boy?.dispose();
  boy = undefined;
});

function enter(): Boy {
  const made = createBoy();
  boy = made;
  bones = {};
  made.object.traverse((node) => {
    if (node instanceof THREE.Bone) bones[node.name] = node;
  });
  input = { xM: 0, zM: 0, headingRad: 0, speedMps: 0, gesture: 'rest', showM: null, lookM: null, mouth: 0 };
  return made;
}
/** Goes north (−z) at the input's speed for `seconds`. */
function go(who: Boy, seconds: number, each?: () => void): void {
  for (let i = 0; i < Math.round(seconds / DT_S); i++) {
    input.zM -= input.speedMps * DT_S;
    who.update(DT_S, input);
    who.object.updateMatrixWorld(true);
    each?.();
  }
}
/** Where a joint is, over the floor his soles stand on. */
const at = (joint: BoyJoint): THREE.Vector3 => {
  const point = new THREE.Vector3().setFromMatrixPosition(bones[joint].matrixWorld);
  point.y -= boy?.object.position.y ?? 0;
  return point;
};
/** Which way something modelled along `axis` points now, on a joint. */
const along = (joint: BoyJoint, axis: THREE.Vector3): THREE.Vector3 => axis.clone().transformDirection(bones[joint].matrixWorld);
const body = (who: Boy): THREE.SkinnedMesh => {
  const mesh = who.object.getObjectByName('guide-body');
  if (!(mesh instanceof THREE.SkinnedMesh)) throw new Error('no body');
  return mesh;
};

describe('his body', () => {
  it('is a boy’s of about ten, with a child’s head, and one draw call', () => {
    const who = enter();
    go(who, 0.1);
    const mesh = body(who);
    mesh.computeBoundingBox(); // of the skinned body as it stands
    const { min, max } = mesh.boundingBox as THREE.Box3;
    expect(max.y).toBeCloseTo(CAP_TOP_M, 2);
    expect(min.y).toBeGreaterThan(-0.005);
    expect(max.x - min.x).toBeLessThan(0.75);
    // From the chin to the top of the head he measures more of his height than a grown-up, whose head is an eighth of it.
    expect(CAP_TOP_M / (CAP_TOP_M - CHIN_M)).toBeLessThan(6.5);
    expect(BOY_EYES_M[1]).toBeGreaterThan(CHIN_M);
    let drawn = 0;
    who.object.traverse((node) => (drawn += node instanceof THREE.Mesh ? 1 : 0));
    expect(drawn).toBe(1);
    expect((mesh.geometry.index?.count ?? 0) / 3).toBeLessThan(30_000);
  });
});

describe('his walk', () => {
  it('keeps a foot that bears where it is set down, and both over the floor', () => {
    const who = enter();
    input.speedMps = WALK_MPS;
    go(who, 1.5);
    let ballM = NaN;
    let worstM = 0;
    let frames = 0;
    go(who, 3, () => {
      for (const side of ['L', 'R'] as const) {
        expect(at(`toe${side}`).y).toBeGreaterThan(0.003);
        expect(at(`foot${side}`).y).toBeGreaterThan((ANKLE_M - 0.03) * BOY_SCALE);
      }
      const { y, z } = at('toeL');
      // The foot bears while the ball of it is as low as it gets.
      if (y > 0.028 * BOY_SCALE) {
        ballM = NaN;
        return;
      }
      if (Number.isNaN(ballM)) ballM = z;
      worstM = Math.max(worstM, Math.abs(z - ballM));
      frames += 1;
    });
    expect(frames).toBeGreaterThan(30);
    expect(worstM).toBeLessThan(0.03);
  });

  it('takes a child’s steps: shorter than a grown-up’s, and more of them', () => {
    // The pose walks at a grown-up's size (pose.ts), so his speed goes in scaled up and the stride comes out scaled down.
    const mps = WALK_MPS / BOY_SCALE;
    const ownStrideM = strideM(mps) * BOY_SCALE;
    expect(ownStrideM).toBeLessThan(strideM(WALK_MPS));
    const stepsPerMin = (2 * 60 * WALK_MPS) / ownStrideM;
    expect(stepsPerMin).toBeGreaterThan(110);
    expect(stepsPerMin).toBeLessThan(160);
    expect(stanceShare(0)).toBeGreaterThan(0.5); // walking, one foot is always down
    expect(footAt(0.1, 1.5, 0, { aheadM: 0, ankleM: 0, slopeRad: 0, toeRad: 0, down: false }).down).toBe(true);
  });
});

describe('his hands', () => {
  it('meet before his chest for the sampeah, the fingers up, and he bows', () => {
    const who = enter();
    go(who, 0.5);
    const headBefore = at('head');
    input.gesture = 'greet';
    go(who, 2);
    const [left, right] = [at('handL'), at('handR')];
    expect(left.distanceTo(right)).toBeLessThan(0.05);
    for (const hand of [left, right]) {
      expect(hand.z).toBeLessThan(-0.1); // before him
      expect(hand.y).toBeGreaterThan(at('chest').y);
      expect(hand.y).toBeLessThan(CHIN_M);
    }
    for (const hand of ['handL', 'handR'] as const) expect(along(hand, new THREE.Vector3(0, -1, 0)).y).toBeGreaterThan(0.75); // modelled pointing down
    expect(at('head').z).toBeLessThan(headBefore.z - 0.03);
    expect(along('head', new THREE.Vector3(0, 0, -1)).y).toBeLessThan(-0.2); // he looks down
    input.gesture = 'rest';
    go(who, 1.5);
    expect(at('handL').distanceTo(at('handR'))).toBeGreaterThan(0.25);
  });

  it.each([
    ['right', 'R', 'L', new THREE.Vector3(3, 1.4, -1)],
    ['left', 'L', 'R', new THREE.Vector3(-3, 1.4, 1)],
  ] as const)('show a machine at his %s with that arm out and its palm up, never across himself', (_side, near, far, machineM) => {
    const who = enter();
    input.gesture = 'show';
    input.showM = machineM;
    go(who, 1.5);
    const shoulder = at(`arm${near}`);
    const reach = at(`hand${near}`).sub(shoulder);
    const wanted = machineM.clone().setY(machineM.y - FLOOR_TOP_M).sub(shoulder);
    expect(reach.length()).toBeGreaterThan(0.35); // the arm nearly straight
    expect(THREE.MathUtils.radToDeg(reach.clone().setY(0).angleTo(wanted.clone().setY(0)))).toBeLessThan(15);
    expect(Math.sign(reach.x)).toBe(Math.sign(machineM.x));
    expect(Math.sign(at(`hand${far}`).x)).toBe(-Math.sign(machineM.x)); // the other hand stays on its side
  });

  it('move while he talks, and hang still while he listens', () => {
    const wander = (gesture: BoyInput['gesture']): number => {
      const who = enter();
      input.gesture = gesture;
      go(who, 1.5);
      const box = new THREE.Box3();
      go(who, 4, () => {
        input.mouth = 0.5 + 0.5 * Math.sin(input.zM);
        box.expandByPoint(at('handR'));
      });
      who.dispose();
      return box.getSize(new THREE.Vector3()).length();
    };
    expect(wander('talk')).toBeGreaterThan(0.06);
    expect(wander('rest')).toBeLessThan(0.03);
  });
});

describe('his face', () => {
  const jawM = (): number => bones['jaw'].position.y;
  it('opens his mouth as far as the voice says, and shuts it when it is still', () => {
    const who = enter();
    go(who, 0.5);
    const shutM = jawM();
    input.mouth = 1;
    go(who, 0.3);
    expect(shutM - jawM()).toBeCloseTo(MOUTH_OPEN_M * HEAD_SCALE, 3);
    input.mouth = 0.4;
    go(who, 0.3);
    expect(shutM - jawM()).toBeCloseTo(0.4 * MOUTH_OPEN_M * HEAD_SCALE, 3);
    input.mouth = 0;
    go(who, 0.3);
    expect(jawM()).toBeCloseTo(shutM, 3);
  });

  it('blinks every few seconds, for a fifth of a second', () => {
    const who = enter();
    let blinks = 0;
    let shutS = 0;
    let wasShut = false;
    const openM = (go(who, 0.2), bones['lids'].position.y);
    go(who, 60, () => {
      const shut = openM - bones['lids'].position.y > 0.015;
      if (shut && !wasShut) blinks += 1;
      if (shut) shutS += DT_S;
      wasShut = shut;
    });
    expect(blinks).toBeGreaterThan(8);
    expect(blinks).toBeLessThan(25);
    expect(shutS / blinks).toBeLessThan(0.2);
  });

  it('turns to the viewer, but no further than a neck goes', () => {
    const who = enter();
    const facing = (): number => {
      const ahead = along('head', new THREE.Vector3(0, 0, -1));
      return THREE.MathUtils.radToDeg(Math.atan2(ahead.x, -ahead.z));
    };
    input.lookM = new THREE.Vector3(1.5, 1.4, -2.6);
    go(who, 1.5);
    expect(facing()).toBeGreaterThan(20);
    expect(facing()).toBeLessThan(40);
    input.lookM = new THREE.Vector3(0.3, 1.4, 3); // behind him
    go(who, 1.5);
    expect(Math.abs(facing())).toBeLessThan(75);
  });
});

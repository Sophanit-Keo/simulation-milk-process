// How the guides look and move (phase 35, D45; phase 36, D49): a child's size, feet that stay where they are set down, the
// sampeah with the palms together, an open hand towards what is shown, a mouth that moves with the voice. Measured on the
// skinned body itself, Vina's and Dara's alike.
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { GUIDE_IDS, type GuideId } from '../../../src/contracts';
import { createGuideFigure, type FigureInput, type GuideFigure } from '../../../src/scene/guide/guideFigure';
import { GUIDE_LOOKS, type GuideColor } from '../../../src/scene/guide/guideLooks';
import { GUIDE_EYES_M, GUIDE_SCALE, CAP_TOP_M, CHIN_M, HEAD_SCALE, MOUTH_OPEN_M, type GuideJoint } from '../../../src/scene/guide/guideSkeleton';
import { FLOOR_TOP_M } from '../../../src/scene/walk/inspector';
import { footAt, stanceShare, strideM } from '../../../src/scene/walk/pose';
import { ANKLE_M, JOINTS } from '../../../src/scene/walk/skeleton';

const DT_S = 1 / 60;
/** As guideMode.ts has them walk. */
const WALK_MPS = 1.35;

let figure: GuideFigure | undefined;
let bones: Record<string, THREE.Object3D>;
let input: FigureInput;
afterEach(() => {
  figure?.dispose();
  figure = undefined;
});

function enter(who: GuideId): GuideFigure {
  const made = createGuideFigure(who);
  figure = made;
  bones = {};
  made.object.traverse((node) => {
    if (node instanceof THREE.Bone) bones[node.name] = node;
  });
  input = { xM: 0, zM: 0, headingRad: 0, speedMps: 0, gesture: 'rest', showM: null, lookM: null, mouth: 0 };
  return made;
}
/** Goes north (−z) at the input's speed for `seconds`. */
function go(guide: GuideFigure, seconds: number, each?: () => void): void {
  for (let i = 0; i < Math.round(seconds / DT_S); i++) {
    input.zM -= input.speedMps * DT_S;
    guide.update(DT_S, input);
    guide.object.updateMatrixWorld(true);
    each?.();
  }
}
/** Where a joint is, over the floor the soles stand on. */
const at = (joint: GuideJoint): THREE.Vector3 => {
  const point = new THREE.Vector3().setFromMatrixPosition(bones[joint].matrixWorld);
  point.y -= figure?.object.position.y ?? 0;
  return point;
};
/** Which way something modelled along `axis` points now, on a joint. */
const along = (joint: GuideJoint, axis: THREE.Vector3): THREE.Vector3 => axis.clone().transformDirection(bones[joint].matrixWorld);
const body = (guide: GuideFigure): THREE.SkinnedMesh => {
  const mesh = guide.object.getObjectByName('guide-body');
  if (!(mesh instanceof THREE.SkinnedMesh)) throw new Error('no body');
  return mesh;
};
/** The numbers of the body's points that have one of these colours of the guide's. */
const pointsIn = (guide: GuideFigure, who: GuideId, ...colors: GuideColor[]): number[] => {
  const color = body(guide).geometry.getAttribute('color');
  const wanted = colors.map((name) => new THREE.Color(GUIDE_LOOKS[who].colors[name]));
  return Array.from({ length: color.count }, (_, i) => i).filter((i) => wanted.some(({ r, g, b }) => Math.abs(color.getX(i) - r) + Math.abs(color.getY(i) - g) + Math.abs(color.getZ(i) - b) < 1e-4));
};
/** Where points of the body are as it stands now, in its own measures: up from the floor, −z ahead. */
const placed = (guide: GuideFigure, points: readonly number[]): THREE.Vector3[] => points.map((i) => body(guide).getVertexPosition(i, new THREE.Vector3()));

describe.each(GUIDE_IDS)('%s’s', (who) => {
  describe('body', () => {
    it('is a child’s of about ten, with a child’s head, and one draw call', () => {
      const guide = enter(who);
      go(guide, 0.1);
      const mesh = body(guide);
      mesh.computeBoundingBox(); // of the skinned body as it stands
      const { min, max } = mesh.boundingBox as THREE.Box3;
      expect(max.y).toBeCloseTo(CAP_TOP_M, 2);
      expect(min.y).toBeGreaterThan(-0.005);
      expect(max.x - min.x).toBeLessThan(0.75);
      // From the chin to the top a child's head is more of the height than a grown-up's, whose head is an eighth of it.
      expect(CAP_TOP_M / (CAP_TOP_M - CHIN_M)).toBeLessThan(6.5);
      expect(GUIDE_EYES_M[1]).toBeGreaterThan(CHIN_M);
      let drawn = 0;
      guide.object.traverse((node) => (drawn += node instanceof THREE.Mesh ? 1 : 0));
      expect(drawn).toBe(1);
      expect((mesh.geometry.index?.count ?? 0) / 3).toBeLessThan(30_000);
    });

    it('is dressed as a visitor to a dairy must be: no bare skin but the face, the neck and the hands, and closed shoes', () => {
      const guide = enter(who);
      go(guide, 0.1);
      const lowest = (...colors: GuideColor[]): number => Math.min(...placed(guide, pointsIn(guide, who, ...colors)).map(({ y }) => y));
      expect(lowest('skin', 'skinShade')).toBeGreaterThan(at('shinL').y);
      const legs: GuideColor = GUIDE_LOOKS[who].legs === 'skirt' ? 'stocking' : 'trousers';
      expect(lowest(legs)).toBeLessThan(at('footL').y + 0.03);
      expect(lowest('coat', 'coatShade')).toBeGreaterThan(at('shinL').y);
    });
  });

  describe('walk', () => {
    it('keeps a foot that bears where it is set down, and both over the floor', () => {
      const guide = enter(who);
      input.speedMps = WALK_MPS;
      go(guide, 1.5);
      let ballM = NaN;
      let worstM = 0;
      let frames = 0;
      go(guide, 3, () => {
        for (const side of ['L', 'R'] as const) {
          expect(at(`toe${side}`).y).toBeGreaterThan(0.003);
          expect(at(`foot${side}`).y).toBeGreaterThan((ANKLE_M - 0.03) * GUIDE_SCALE);
        }
        const { y, z } = at('toeL');
        // The foot bears while the ball of it is as low as it gets.
        if (y > 0.028 * GUIDE_SCALE) {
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
      // The pose walks at a grown-up's size (pose.ts), so a child's speed goes in scaled up and the stride comes out scaled down.
      const mps = WALK_MPS / GUIDE_SCALE;
      const ownStrideM = strideM(mps) * GUIDE_SCALE;
      expect(ownStrideM).toBeLessThan(strideM(WALK_MPS));
      const stepsPerMin = (2 * 60 * WALK_MPS) / ownStrideM;
      expect(stepsPerMin).toBeGreaterThan(110);
      expect(stepsPerMin).toBeLessThan(160);
      expect(stanceShare(0)).toBeGreaterThan(0.5); // walking, one foot is always down
      expect(footAt(0.1, 1.5, 0, { aheadM: 0, ankleM: 0, slopeRad: 0, toeRad: 0, down: false }).down).toBe(true);
    });
  });

  describe('hands', () => {
    it('meet before the chest for the sampeah, the fingers up, with a bow', () => {
      const guide = enter(who);
      go(guide, 0.5);
      const headBefore = at('head');
      input.gesture = 'greet';
      go(guide, 2);
      const [left, right] = [at('handL'), at('handR')];
      expect(left.distanceTo(right)).toBeLessThan(0.05);
      for (const hand of [left, right]) {
        expect(hand.z).toBeLessThan(-0.1); // in front
        expect(hand.y).toBeGreaterThan(at('chest').y);
        expect(hand.y).toBeLessThan(CHIN_M);
      }
      for (const hand of ['handL', 'handR'] as const) expect(along(hand, new THREE.Vector3(0, -1, 0)).y).toBeGreaterThan(0.75); // modelled pointing down
      expect(at('head').z).toBeLessThan(headBefore.z - 0.03);
      expect(along('head', new THREE.Vector3(0, 0, -1)).y).toBeLessThan(-0.2); // the eyes go down
      input.gesture = 'rest';
      go(guide, 1.5);
      expect(at('handL').distanceTo(at('handR'))).toBeGreaterThan(0.25);
    });

    it.each([
      ['right', 'R', 'L', new THREE.Vector3(3, 1.4, -1)],
      ['left', 'L', 'R', new THREE.Vector3(-3, 1.4, 1)],
    ] as const)('show a machine on the %s with that arm out and its palm up, never across the body', (_side, near, far, machineM) => {
      const guide = enter(who);
      input.gesture = 'show';
      input.showM = machineM;
      go(guide, 1.5);
      const shoulder = at(`arm${near}`);
      const reach = at(`hand${near}`).sub(shoulder);
      const wanted = machineM.clone().setY(machineM.y - FLOOR_TOP_M).sub(shoulder);
      expect(reach.length()).toBeGreaterThan(0.35); // the arm nearly straight
      expect(THREE.MathUtils.radToDeg(reach.clone().setY(0).angleTo(wanted.clone().setY(0)))).toBeLessThan(15);
      expect(Math.sign(reach.x)).toBe(Math.sign(machineM.x));
      expect(Math.sign(at(`hand${far}`).x)).toBe(-Math.sign(machineM.x)); // the other hand stays on its side
    });

    it('move with the talk, and hang still while listening', () => {
      const wander = (gesture: FigureInput['gesture']): number => {
        const guide = enter(who);
        input.gesture = gesture;
        go(guide, 1.5);
        const box = new THREE.Box3();
        go(guide, 4, () => {
          input.mouth = 0.5 + 0.5 * Math.sin(input.zM);
          box.expandByPoint(at('handR'));
        });
        guide.dispose();
        return box.getSize(new THREE.Vector3()).length();
      };
      expect(wander('talk')).toBeGreaterThan(0.06);
      expect(wander('rest')).toBeLessThan(0.03);
    });
  });

  describe('face', () => {
    const jawM = (): number => bones['jaw'].position.y;
    it('opens the mouth as far as the voice says, and shuts it when it is still', () => {
      const guide = enter(who);
      go(guide, 0.5);
      const shutM = jawM();
      input.mouth = 1;
      go(guide, 0.3);
      expect(shutM - jawM()).toBeCloseTo(MOUTH_OPEN_M * HEAD_SCALE, 3);
      input.mouth = 0.4;
      go(guide, 0.3);
      expect(shutM - jawM()).toBeCloseTo(0.4 * MOUTH_OPEN_M * HEAD_SCALE, 3);
      input.mouth = 0;
      go(guide, 0.3);
      expect(jawM()).toBeCloseTo(shutM, 3);
    });

    it('blinks every few seconds, for a fifth of a second', () => {
      const guide = enter(who);
      let blinks = 0;
      let shutS = 0;
      let wasShut = false;
      const openM = (go(guide, 0.2), bones['lids'].position.y);
      go(guide, 60, () => {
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
      const guide = enter(who);
      const facing = (): number => {
        const ahead = along('head', new THREE.Vector3(0, 0, -1));
        return THREE.MathUtils.radToDeg(Math.atan2(ahead.x, -ahead.z));
      };
      input.lookM = new THREE.Vector3(1.5, 1.4, -2.6);
      go(guide, 1.5);
      expect(facing()).toBeGreaterThan(20);
      expect(facing()).toBeLessThan(40);
      input.lookM = new THREE.Vector3(0.3, 1.4, 3); // behind
      go(guide, 1.5);
      expect(Math.abs(facing())).toBeLessThan(75);
    });
  });
});

describe('Vina, a girl, and Dara, a boy,', () => {
  it('are told apart by a skirt to the knees, two buns and long lashes on her, and trousers and a peaked cap on him', () => {
    const seen = (who: GuideId): Record<string, number> => {
      const guide = enter(who);
      go(guide, 0.1);
      const [skirt, trousers, hair, lashes, cap] = (['skirt', 'trousers', 'hair', 'lash', 'cap'] as const).map((color) => placed(guide, pointsIn(guide, who, color)));
      const found = {
        hem: Math.min(...skirt.map(({ y }) => y)),
        trousers: trousers.length,
        // How far the hair stands out to the side, and how far the cap reaches ahead of the eyes.
        hairM: Math.max(...hair.map(({ x }) => Math.abs(x))),
        capM: at('eyes').z - Math.min(...cap.map(({ z }) => z)),
        lashes: lashes.length,
      };
      guide.dispose();
      return found;
    };
    const [vina, dara] = [seen('vina'), seen('dara')];
    expect(vina.hem).toBeCloseTo(JOINTS.shinL.atM[1] * GUIDE_SCALE, 1);
    expect(vina.trousers).toBe(0);
    expect(dara.trousers).toBeGreaterThan(0);
    expect(vina.hairM).toBeGreaterThan(dara.hairM + 0.02);
    expect(dara.capM).toBeGreaterThan(vina.capM + 0.02);
    expect(vina.lashes).toBeGreaterThan(dara.lashes);
  });

  it('walk without a leg coming through her skirt', () => {
    const guide = enter('vina');
    const index = body(guide).geometry.index as THREE.BufferAttribute;
    const cloth = new Set(pointsIn(guide, 'vina', 'skirt', 'coat'));
    const corners = Array.from({ length: index.count }, (_, i) => index.getX(i)).filter((_, i) => cloth.has(index.getX(i - (i % 3))));
    const legs = pointsIn(guide, 'vina', 'stocking');
    const inward = new THREE.Ray();
    const metM = new THREE.Vector3();
    let throughM = 0;
    let frame = 0;
    input.speedMps = WALK_MPS;
    go(guide, 1.5);
    go(guide, 1, () => {
      if (frame++ % 6 !== 0) return;
      const clothM = placed(guide, corners);
      const hem = Math.min(...clothM.map(({ y }) => y));
      for (const legM of placed(guide, legs)) {
        if (legM.y < hem) continue;
        // Cloth close by on the way in to the middle of the body: the leg is outside it.
        inward.set(legM, new THREE.Vector3(-legM.x, 0, -legM.z).normalize());
        for (let i = 0; i < clothM.length; i += 3) {
          const met = inward.intersectTriangle(clothM[i], clothM[i + 1], clothM[i + 2], false, metM);
          if (met && metM.distanceTo(legM) < 0.06) throughM = Math.max(throughM, metM.distanceTo(legM));
        }
      }
    });
    expect(throughM).toBeLessThan(0.006);
  });
});

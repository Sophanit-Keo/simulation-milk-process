// The guided tour's 3D side on the whole plant (phase 35, D46): the camera comes down to the guide, who walks in and faces
// the viewer before they may speak, goes from machine to machine, gives the camera away and takes it back, and is gone once
// the tour is over; and Vina and Dara take turns (phase 36, D49). The screen's side, which says what they do, is played by
// the tests; the drawing itself is the browser tests'.
import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGuideLink, GUIDE_IDS, type GuideId, type GuideLink, type StageId } from '../../../src/contracts';
import { buildGuide } from '../../../src/scene/guide/guideMesh';
import { createGuideMode, type GuideMode } from '../../../src/scene/guide/guideMode';
import { CLOSE_UPS, type CloseUpView } from '../../../src/scene/guide/closeUps';
import { SHOTS } from '../../../src/scene/guide/shots';
import { wrapRad } from '../../../src/scene/guide/framing';
import { stubMatchMedia, stubTheme } from '../browserStubs';
import { buildTestPlant, type TestPlant } from '../walk/plantHelper';

const DT_S = 1 / 30;
const WIDE_M = new THREE.Vector3(0, 40, 60);

let plant: TestPlant;
let link: GuideLink;
let camera: THREE.PerspectiveCamera;
let controls: OrbitControls;
let mode: GuideMode;
let left: StageId[];
let cuts: number;

beforeAll(() => {
  stubTheme();
  plant = buildTestPlant();
});
afterAll(() => vi.unstubAllGlobals());

function open(lessMotion = false): void {
  stubMatchMedia((query) => lessMotion && query.includes('reduced-motion'));
  link = createGuideLink();
  camera = new THREE.PerspectiveCamera(40, 686 / 531, 0.05, 400);
  camera.position.copy(WIDE_M);
  camera.lookAt(0, 0, 0);
  controls = { domElement: { clientWidth: 686, clientHeight: 531 }, target: new THREE.Vector3() } as unknown as OrbitControls;
  left = [];
  cuts = 0;
  mode = createGuideMode({ scene: plant.scene, camera, controls, equipment: plant.equipment, link, onCut: () => (cuts += 1), onLeft: (stage) => left.push(stage) });
}
beforeEach(() => {
  open();
  return () => {
    mode.dispose();
    expect(plant.scene.getObjectByName('guide')).toBeUndefined();
  };
});

const guides = (): THREE.Object3D[] => plant.scene.children.filter(({ name }) => name === 'guide');
/** The guide who is in the plant. */
const guide = (): THREE.Object3D => guides().find(({ visible }) => visible) as THREE.Object3D;
const isSeen = (): boolean => guides().some(({ visible }) => visible);
const step = (seconds: number, each?: () => void): void => {
  for (let i = 0; i < Math.round(seconds / DT_S); i++) {
    mode.update(DT_S, false);
    each?.();
  }
};
/** Steps until `done`, `limitS` at most; how long it took. */
const until = (done: () => boolean, limitS = 12): number => {
  let s = 0;
  while (!done() && s < limitS) {
    mode.update(DT_S, false);
    s += DT_S;
  }
  expect(done(), `within ${limitS} s`).toBe(true);
  return s;
};
/** The screen sends the guide to a stage, as guideTour.ts does. */
const send = (stage: StageId, machineId: string | null = Object.keys(SHOTS[stage])[0], greets = false): void => {
  Object.assign(link.cue, { stop: link.cue.stop + 1, stage, machineId, doing: greets ? 'greet' : 'rest' });
};
const isThere = (): boolean => link.state.thereAt === link.cue.stop;
/** Sends a guide, and has them talk once they are there. */
const bring = (stage: StageId, machineId?: string, who: GuideId = 'vina'): void => {
  mode.begin(who);
  send(stage, machineId);
  until(isThere);
  link.cue.doing = 'talk';
};
const guideM = (): THREE.Vector3 => guide().position;
const awayM = (): number => Math.hypot(camera.position.x - guideM().x, camera.position.z - guideM().z);
/** How far the guide is from facing the camera. */
const turnedDeg = (): number => {
  const wanted = Math.atan2(camera.position.x - guideM().x, -(camera.position.z - guideM().z));
  return THREE.MathUtils.radToDeg(Math.abs(wrapRad(wanted + guide().rotation.y)));
};

describe('the guide comes', () => {
  it('not before a tour sends them, nor while the camera still flies to the stage', () => {
    step(1);
    expect(isSeen()).toBe(false);
    mode.begin('vina');
    send(3);
    for (let i = 0; i < 60; i++) expect(mode.update(DT_S, true)).toBe(false);
    expect(isSeen()).toBe(false);
    expect(camera.position.distanceTo(WIDE_M)).toBe(0);
  });

  it('once the wide view has stood for a moment: they walk in, the camera comes down, and they may speak when they face the viewer', () => {
    mode.begin('vina');
    send(3);
    step(0.4);
    expect(isSeen()).toBe(false);
    until(isSeen, 0.5);
    const { atM, fromM } = SHOTS[3]['homogenizer'];
    expect(Math.hypot(guideM().x - (fromM?.[0] ?? 0), guideM().z - (fromM?.[1] ?? 0))).toBeLessThan(0.2);
    expect(link.state.thereAt).toBe(0);
    const tookS = until(isThere, 6);
    expect(tookS).toBeGreaterThan(1.5);
    expect([guideM().x, guideM().z]).toEqual(atM.map((m) => expect.closeTo(m, 3)));
    expect(turnedDeg()).toBeLessThan(35);
    step(1.5);
    expect(turnedDeg()).toBeLessThan(12);
    expect(awayM()).toBeCloseTo(SHOTS[3]['homogenizer'].distanceM, 0);
    expect(camera.position.y).toBeLessThan(2.5);
    expect(camera.fov).toBe(46);
    expect(mode.debugState()).toMatchObject({ phase: 'there', stage: 3, camera: true, machineId: 'homogenizer' });
  });

  it('nearer and more in the middle to say hello', () => {
    mode.begin('vina');
    send(1, null, true);
    until(isThere);
    step(2.5);
    const nearM = awayM();
    link.cue.doing = 'talk';
    link.cue.machineId = 'silo-a';
    step(3);
    expect(nearM).toBeLessThan(awayM());
    expect(nearM).toBeLessThan(2.75);
    expect(nearM).toBeGreaterThan(2.5);
  });

  it('is in the part of the picture that the card leaves free', () => {
    link.cue.coveredPx.bottom = 150;
    bring(3);
    step(3);
    const cap = guideM().clone().setY(guideM().y + 1.42).project(camera);
    const knee = guideM().clone().setY(guideM().y + 0.75).project(camera);
    expect(cap.y).toBeLessThan(1);
    expect(knee.y).toBeGreaterThan(-1 + (2 * 150) / 531);
    expect(Math.sign(cap.x)).toBe(Math.sign(SHOTS[3]['homogenizer'].acrossFrac));
  });
});

describe('the guide shows the machines', () => {
  it('walks to a neighbour’s, and the camera goes along', () => {
    bring(1, 'separator');
    step(3); // it has been shown
    const from = guideM().clone();
    link.cue.machineId = 'standardization-skid';
    step(3);
    // Those two share a place, and the camera swings round the guide.
    expect(guideM().distanceTo(from)).toBe(0);
    expect(mode.debugState().machineId).toBe('standardization-skid');
    bring(5);
    step(3);
    link.cue.machineId = 'tubular-cooler';
    let farthestM = 0;
    let moved = 0;
    const last = guideM().clone();
    step(5, () => {
      farthestM = Math.max(farthestM, awayM());
      moved = Math.max(moved, guideM().distanceTo(last) / DT_S);
      last.copy(guideM());
    });
    expect([guideM().x, guideM().z]).toEqual(SHOTS[5]['tubular-cooler'].atM.map((m) => expect.closeTo(m, 3)));
    expect(moved).toBeLessThan(1.6); // a walk, no jump
    expect(farthestM).toBeLessThan(5);
  });

  it('has the picture cut to one further off, and walks into it', () => {
    bring(1);
    step(3);
    const before = camera.position.clone();
    link.cue.machineId = 'separator';
    step(DT_S * 2);
    expect(camera.position.distanceTo(before)).toBeGreaterThan(4); // from the silos to the separator in one frame
    const { fromM, atM } = SHOTS[1]['separator'];
    expect(Math.hypot(guideM().x - (fromM?.[0] ?? 0), guideM().z - (fromM?.[1] ?? 0))).toBeLessThan(0.3);
    const still = camera.position.clone();
    step(1.5);
    expect(camera.position.distanceTo(still)).toBeLessThan(0.2); // the picture waits
    until(() => guideM().x === atM[0] && guideM().z === atM[1], 4);
  });

  it('moves the mouth with the voice, and is still while the viewer has paused the talk', () => {
    bring(3);
    const jaw = guide().getObjectByName('jaw') as THREE.Object3D;
    step(1);
    const shutM = jaw.position.y;
    link.cue.mouth = 1;
    step(0.3);
    expect(shutM - jaw.position.y).toBeGreaterThan(0.02);
    link.cue.mouth = 0;
    link.cue.doing = 'rest';
    step(0.3);
    expect(jaw.position.y).toBeCloseTo(shutM, 3);
  });

  it('names the one machine that is shown', () => {
    bring(4);
    step(2);
    expect(mode.near).toMatchObject({ xM: guideM().x, zM: guideM().z, machineId: 'steam-injector', withinM: 0 });
    expect(mode.near?.labelM).not.toBeNull();
  });
});

/** All the guide's places: a stage and one of its machines. */
const PLACES = Object.entries(SHOTS).flatMap(([stage, views]) => Object.keys(views).map((machineId) => ({ stage: Number(stage) as StageId, machineId })));
/** What a label takes, in pixels from the picture's top left: the longest is 257 px long, and all are 22 px high at most; in a large view 322 and 28. */
const LONGEST_PX = 257;
const LONGEST_LARGE_PX = 322;
const labelBox = (longPx: number) => {
  const { clientWidth, clientHeight } = controls.domElement as HTMLElement;
  const highPx = clientWidth < 700 ? 22 : 28;
  const at = mode.near?.labelM?.clone().project(camera) ?? new THREE.Vector3(NaN, NaN, NaN);
  const { x, y } = mode.near?.labelCentre ?? { x: NaN, y: NaN };
  const left = ((at.x + 1) / 2) * clientWidth - x * longPx;
  const top = ((1 - at.y) / 2) * clientHeight - y * highPx;
  return { left, right: left + longPx, top, bottom: top + highPx };
};
type Box = ReturnType<typeof labelBox>;
const overlap = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const faceBox = (): Box => {
  const { clientWidth, clientHeight } = controls.domElement as HTMLElement;
  const px = (upM: number): [number, number] => {
    const at = guideM().clone().setY(guideM().y + upM).project(camera);
    return [((at.x + 1) / 2) * clientWidth, ((1 - at.y) / 2) * clientHeight];
  };
  const [middle, top] = px(1.38);
  const [, bottom] = px(1.14);
  const half = (bottom - top) / 2;
  return { left: middle - half, right: middle + half, top, bottom };
};
const setWindow = (width: number, height: number): void => {
  Object.assign(controls.domElement as HTMLElement, { clientWidth: width, clientHeight: height });
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
};

describe('a close-up', () => {
  /** The guide has shown the homogenizer, and talks on with its close-up. */
  const showClose = (): void => {
    bring(3);
    step(3);
    link.cue.closeUp = 'homogenizer';
  };

  it('cuts to the machine once the guide has shown it, without them, and moves slowly past', () => {
    bring(3);
    link.cue.closeUp = 'homogenizer';
    step(2);
    expect(mode.debugState().closeUp).toBeNull(); // they show it first
    const before = camera.position.clone();
    step(1.2);
    expect(mode.debugState()).toMatchObject({ closeUp: 'homogenizer', camera: true, phase: 'there' });
    expect(cuts).toBe(1);
    expect(isSeen()).toBe(false);
    expect(camera.position.distanceTo(before)).toBeGreaterThan(0.5);
    const { lookM: [xM, yM, zM], distanceM } = CLOSE_UPS[3]?.homogenizer as CloseUpView;
    const looksAt = new THREE.Vector3(xM, yM, zM);
    const last = camera.position.clone();
    let farthestM = 0;
    let wayM = 0;
    step(5, () => {
      const moved = camera.position.distanceTo(last);
      farthestM = Math.max(farthestM, moved);
      wayM += moved;
      last.copy(camera.position);
    });
    expect(farthestM).toBeLessThan(0.02);
    expect(wayM).toBeGreaterThan(0.2);
    expect(camera.position.distanceTo(looksAt)).toBeGreaterThan(0.85 * distanceM);
    expect(camera.position.distanceTo(looksAt)).toBeLessThan(1.25 * distanceM);
    const seen = looksAt.project(camera);
    expect(Math.abs(seen.x)).toBeLessThan(0.05);
    expect(Math.abs(seen.y)).toBeLessThan(0.1);
  });

  it('gives the picture back to the guide, who stands as before and faces the viewer', () => {
    showClose();
    const was = camera.position.clone();
    step(4);
    expect(camera.position.distanceTo(was)).toBeGreaterThan(0.5);
    link.cue.closeUp = null;
    step(DT_S);
    expect(cuts).toBe(2);
    expect(isSeen()).toBe(true);
    expect(camera.position.distanceTo(was)).toBeLessThan(0.35);
    expect(turnedDeg()).toBeLessThan(15);
    expect(link.state.thereAt).toBe(link.cue.stop);
  });

  it('names its own machine, and has the shadows and the lamps with it, however far off the guide stands', () => {
    bring(9, 'qa-lab');
    step(4);
    link.cue.closeUp = 'quarantine';
    step(1);
    const [xM, , zM] = CLOSE_UPS[9]?.quarantine.lookM ?? [];
    expect(mode.near).toMatchObject({ xM, zM, machineId: 'quarantine' });
  });

  it('leaves the camera there if the viewer takes it, and goes back to the guide when they give it back', () => {
    showClose();
    step(1);
    const was = camera.position.clone();
    mode.letGo();
    step(1);
    expect(camera.position.distanceTo(was)).toBe(0);
    expect(cuts).toBe(1); // nothing to fade: the picture stays
    expect(isSeen()).toBe(true);
    expect(mode.near).toMatchObject({ machineId: 'homogenizer' });
    link.cue.closeUp = null;
    link.cue.follow += 1;
    step(2.5);
    expect(mode.debugState()).toMatchObject({ camera: true, closeUp: null });
    expect(awayM()).toBeCloseTo(SHOTS[3]['homogenizer'].distanceM, 0);
  });

  it('is over when the tour goes on or ends', () => {
    showClose();
    step(1);
    expect(isSeen()).toBe(false);
    send(4);
    step(DT_S);
    expect(mode.debugState().closeUp).toBeNull();
    expect(cuts).toBe(1); // the camera flies on from the machine: no cut, and nothing to fade
    until(isThere);
    expect(mode.near?.machineId).toBe(link.cue.machineId);
    link.cue.closeUp = null;
    mode.end();
    step(4);
    expect(isSeen()).toBe(false);
    expect(mode.near).toBeNull();
  });

  it('stands still for less motion', () => {
    mode.dispose();
    open(true);
    showClose();
    step(0.1);
    expect(mode.debugState().closeUp).toBe('homogenizer');
    const was = camera.position.clone();
    step(3);
    expect(camera.position.distanceTo(was)).toBe(0);
  });
});

describe('the name of the machine that is shown', () => {
  it.each([
    { window: 'a laptop’s', width: 686, height: 531, covered: { top: 0, right: 0, bottom: 150 }, note: [0, 0], buttons: [215, 46] },
    { window: 'a laptop’s, with a scenario’s note', width: 686, height: 531, covered: { top: 0, right: 0, bottom: 150 }, note: [340, 120], buttons: [215, 46] },
    { window: 'a desk’s in the full view, with the stage’s panel', width: 1440, height: 900, covered: { top: 62, right: 340, bottom: 172 }, note: [0, 0], buttons: [270, 46] },
    { window: 'a phone’s', width: 358, height: 490, covered: { top: 0, right: 0, bottom: 191 }, note: [0, 0], buttons: [188, 44] },
  ])('stands where it can be read at all places, in $window window: in the picture, off the buttons and off the guide’s face', ({ width, height, covered, note, buttons }) => {
    mode.dispose();
    open(true); // for less motion, so that the guide stands at each place at once
    setWindow(width, height);
    Object.assign(link.cue.coveredPx, covered);
    Object.assign(link.cue.cornersPx.left, { width: note[0], height: note[1] });
    Object.assign(link.cue.cornersPx.right, { width: buttons[0], height: buttons[1] });
    mode.begin('vina');
    const wrong: string[] = [];
    for (const { stage, machineId } of PLACES) {
      send(stage, machineId);
      link.cue.doing = 'talk';
      step(0.2);
      expect(mode.debugState()).toMatchObject({ phase: 'there', stage, machineId });
      for (const longPx of [80, width < 700 ? LONGEST_PX : LONGEST_LARGE_PX]) {
        const label = labelBox(longPx);
        const flaws = {
          'out of the picture': !(label.left >= 0 && label.right <= width - covered.right && label.top >= covered.top && label.bottom <= height - covered.bottom),
          'under the note': overlap(label, { left: 0, top: 0, right: note[0], bottom: note[1] }),
          'under the buttons': overlap(label, { left: width - buttons[0], top: 0, right: width, bottom: buttons[1] }),
          'on the face': overlap(label, faceBox()),
        };
        for (const [flaw, has] of Object.entries(flaws)) if (has) wrong.push(`${stage} ${machineId} (${longPx} px): ${flaw}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('gives way to the buttons and to the guide’s head little by little', () => {
    mode.dispose();
    open(true);
    setWindow(686, 531);
    mode.begin('vina');
    /** Changes the picture a pixel at a time: how far the label goes up or down over it all, and in one step at most. */
    const slide = (toPx: number, set: (px: number) => void): { wayPx: number; stepPx: number } => {
      const tops: number[] = [];
      for (let px = 0; px <= toPx; px++) {
        set(px);
        step(DT_S);
        tops.push(labelBox(LONGEST_PX).top);
      }
      set(0);
      return { wayPx: Math.max(...tops) - Math.min(...tops), stepPx: Math.max(...tops.slice(1).map((top, n) => Math.abs(top - (tops[n] ?? top)))) };
    };
    const slides = { buttons: [] as ReturnType<typeof slide>[], head: [] as ReturnType<typeof slide>[] };
    for (const { stage, machineId } of PLACES) {
      send(stage, machineId);
      link.cue.doing = 'talk';
      step(0.2);
      // The buttons grow over the label from the right; a card grows from the left and pushes the guide, but not as fast as the label.
      slides.buttons.push(slide(500, (width) => Object.assign(link.cue.cornersPx.right, { width, height: 46 })));
      slides.head.push(slide(400, (left) => Object.assign(link.cue.coveredPx, { left })));
    }
    for (const all of Object.values(slides)) {
      expect(Math.max(...all.map(({ wayPx }) => wayPx))).toBeGreaterThan(30);
      expect(Math.max(...all.map(({ stepPx }) => stepPx))).toBeLessThan(4);
    }
  });

  it('never jumps while the camera sways', () => {
    Object.assign(link.cue.cornersPx.right, { width: 215, height: 46 });
    link.cue.coveredPx.bottom = 150;
    mode.begin('vina');
    let farthestPx = 0;
    for (const { stage, machineId } of PLACES) {
      send(stage, machineId);
      until(isThere);
      link.cue.doing = 'talk';
      step(2);
      let last = labelBox(LONGEST_PX);
      step(20, () => {
        const now = labelBox(LONGEST_PX);
        farthestPx = Math.max(farthestPx, Math.hypot(now.left - last.left, now.top - last.top));
        last = now;
      });
    }
    expect(farthestPx).toBeLessThan(2);
  });
});

describe('the camera', () => {
  it('is the viewer’s from the moment they take it, until they give it back', () => {
    bring(3);
    step(2);
    mode.letGo();
    expect(link.state.viewerHas).toBe(true);
    camera.position.set(-14, 6, -4);
    const theirs = camera.position.clone();
    for (let i = 0; i < 30; i++) expect(mode.update(DT_S, false)).toBe(false);
    expect(camera.position.distanceTo(theirs)).toBe(0);
    expect(mode.debugState().phase).toBe('there'); // the talk goes on meanwhile
    link.cue.follow += 1;
    expect(mode.update(DT_S, false)).toBe(true);
    expect(link.state.viewerHas).toBe(false);
    step(2.5);
    expect(awayM()).toBeLessThan(3.2);
  });

  it('is the guide’s again at the next stage', () => {
    bring(3);
    mode.letGo();
    step(0.5);
    send(4);
    until(isThere);
    expect(link.state.viewerHas).toBe(false);
    expect(mode.debugState().camera).toBe(true);
  });

  it('stands still for a viewer who asks for less motion, and the guide stands there at once', () => {
    mode.dispose();
    open(true);
    mode.begin('vina');
    send(3);
    step(DT_S * 2);
    expect([guideM().x, guideM().z]).toEqual(SHOTS[3]['homogenizer'].atM.map((m) => expect.closeTo(m, 3)));
    expect(isThere()).toBe(true);
    link.cue.doing = 'talk';
    step(0.2);
    const at = camera.position.clone();
    step(2);
    expect(camera.position.distanceTo(at)).toBeLessThan(1e-6);
    expect(awayM()).toBeCloseTo(2.9, 1);
    // To the next machine, a few steps away, there is no walk and no glide either.
    send(5, 'flash-vessel');
    step(DT_S * 2);
    link.cue.machineId = 'tubular-cooler';
    step(DT_S * 2);
    const next = camera.position.clone();
    expect([guideM().x, guideM().z]).toEqual(SHOTS[5]['tubular-cooler'].atM.map((m) => expect.closeTo(m, 3)));
    step(2);
    expect(camera.position.distanceTo(next)).toBeLessThan(1e-6);
  });
});

describe('the guide goes', () => {
  it('walks off as the tour moves on, and comes in again at the next stage', () => {
    bring(3);
    step(1);
    const from = guideM().clone();
    send(4);
    for (let i = 0; i < 30; i++) mode.update(DT_S, true); // the flight to stage 4's wide view
    expect(link.state.thereAt).toBe(0);
    expect(isSeen()).toBe(true);
    expect(guideM().distanceTo(from)).toBeGreaterThan(0.8);
    for (let i = 0; i < 60; i++) mode.update(DT_S, true);
    expect(isSeen()).toBe(false);
    until(isThere);
    expect([guideM().x, guideM().z]).toEqual(SHOTS[4]['steam-injector'].atM.map((m) => expect.closeTo(m, 3)));
  });

  it('is gone soon after the tour is over, and asks for the stage’s wide view if the camera was theirs', () => {
    bring(3);
    mode.end();
    expect(mode.update(DT_S, false)).toBe(false);
    expect(left).toEqual([3]);
    step(2.5);
    expect(isSeen()).toBe(false);
    expect(link.state.thereAt).toBe(0);
    expect(mode.near).toBeNull();
    expect(left).toEqual([3]);
  });

  it('leaves the camera alone if the viewer had it, or something else moves it already', () => {
    bring(3);
    mode.letGo();
    mode.end();
    step(1);
    expect(left).toEqual([]);
    bring(3);
    mode.end();
    mode.update(DT_S, true); // another flight has begun, to the whole plant
    expect(left).toEqual([]);
  });

  it('goes on as if nothing had been when the tour begins again at once, in the other language', () => {
    bring(3);
    step(1);
    const from = guideM().clone();
    mode.end();
    mode.begin('vina');
    step(0.5);
    expect(mode.debugState()).toMatchObject({ phase: 'there', camera: true });
    expect(guideM().distanceTo(from)).toBe(0);
    expect(left).toEqual([]);
  });
});

describe('Vina and Dara', () => {
  /** Whose body it is: each has another number of points. */
  const whose = (node: THREE.Object3D): GuideId | undefined => {
    const points = (geometry: THREE.BufferGeometry): number => geometry.getAttribute('position').count;
    const { geometry } = node.getObjectByName('guide-body') as THREE.SkinnedMesh;
    return GUIDE_IDS.find((who) => points(buildGuide(who)) === points(geometry));
  };

  it('each have a body of their own, made for the first of their tours', () => {
    expect(guides()).toHaveLength(0);
    expect(mode.debugState().who).toBeNull();
    bring(3);
    expect(guides()).toHaveLength(1);
    expect(mode.debugState()).toMatchObject({ who: 'vina', phase: 'there' });
    const vina = guide();
    expect(whose(vina)).toBe('vina');
    bring(4);
    expect(guide()).toBe(vina);
    expect(guides()).toHaveLength(1);
    bring(3, undefined, 'dara');
    expect(guides()).toHaveLength(2);
    expect(whose(guide())).toBe('dara');
    expect(mode.debugState()).toMatchObject({ who: 'dara', phase: 'there' });
    bring(3);
    expect(guide()).toBe(vina);
    expect(guides()).toHaveLength(2);
  });

  it('are never in the plant together: one goes at once when the other is called, who walks in like at any stop', () => {
    bring(3);
    step(1);
    mode.end();
    mode.begin('dara');
    send(3);
    expect(isSeen()).toBe(false);
    expect(link.state.thereAt).toBe(0);
    let mostSeen = 0;
    const watch = (): void => void (mostSeen = Math.max(mostSeen, guides().filter(({ visible }) => visible).length));
    step(1, watch);
    expect(isSeen()).toBe(true);
    const { fromM } = SHOTS[3]['homogenizer'];
    expect(Math.hypot(guideM().x - (fromM?.[0] ?? 0), guideM().z - (fromM?.[1] ?? 0))).toBeLessThan(1.4);
    until(isThere);
    step(3, watch);
    expect(mostSeen).toBe(1);
    expect(left).toEqual([]);
  });
});

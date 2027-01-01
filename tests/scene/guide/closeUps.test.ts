// The close-ups of the guided tours (phase 37, D54), held to the plant as the browser shows it and to the guides' words and
// recordings: each is there for a line, and long enough to look at; the machine fills the picture, nothing stands before it,
// and no vehicle comes between it and the camera while the plant runs. What they look like was judged by eye, from pictures.
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { GUIDE_IDS, STAGE_IDS, type StageId } from '../../../src/contracts';
import guideJson from '../../../src/data/guide.json';
import voiceJson from '../../../src/data/guideVoice.json';
import { CLOSE_UPS, lookAt, nearAt, turnAt, wayAt, type CloseUpView } from '../../../src/scene/guide/closeUps';
import { distanceFor, fovFor, framePoint, type CameraPose, type Lens } from '../../../src/scene/guide/framing';
import { SHOTS } from '../../../src/scene/guide/shots';
import { BUILDING_BOUNDS } from '../../../src/scene/hall/shell';
import { FLOOR_TOP_M } from '../../../src/scene/layout';
import { createPlantCells, type PlantCells } from '../../../src/scene/walk/plantCells';
import { createWalkGrid, type WalkGrid } from '../../../src/scene/walk/walkGrid';
import { createSim } from '../../../src/sim';
import { plantConfig } from '../../helpers/plantConfig';
import { stubMatchMedia, stubTheme } from '../browserStubs';
import { buildModelPlant, type TestPlant } from '../walk/plantHelper';

/** The full view with the card at its foot, in a desk's window and on a phone held upright. */
const lensOf = (widthPx: number, heightPx: number, cardPx: number): Lens => ({ tanHalfHeight: Math.tan(THREE.MathUtils.degToRad(fovFor(widthPx / heightPx) / 2)), aspect: widthPx / heightPx, leftFrac: -1, rightFrac: 1, topFrac: 1, bottomFrac: -1 + (2 * cardPx) / heightPx });
const WIDE = lensOf(1280, 720, 130);
const UPRIGHT = lensOf(390, 844, 230);
/** From the guide's first word at a machine to the cut: they show it first (guideMode.ts: SHOW_S). */
const SHOWN_S = 2.6;
/** A close-up shorter than this is a flash. */
const SHORTEST_S = 2.4;
/** The walk grid goes no higher: above it nothing drives. */
const GRID_TOP_M = 4;
/** What may pass right before the camera, as part of the picture: the cans on their way through the filler and the seamer. */
const PASSING = ['scm-can-conveyors', 'scm-cans'];

interface Line {
  text: string;
  point?: string;
  close?: string;
}
const TALKS = guideJson.talks as Readonly<Record<string, readonly Line[]>>;
const RECORDINGS = voiceJson as Readonly<Record<string, Readonly<Record<string, Readonly<Record<string, { startsS: number[]; lengthS: number }>>>>>>;

interface Close {
  name: string;
  stage: StageId;
  id: string;
  view: CloseUpView;
}
const closeUps: Close[] = STAGE_IDS.flatMap((stage) => Object.entries(CLOSE_UPS[stage] ?? {}).map(([id, view]) => ({ name: `stage ${stage}, ${id}`, stage, id, view })));

let plant: TestPlant;
let grid: WalkGrid;
let cells: PlantCells;
beforeAll(async () => {
  stubTheme();
  stubMatchMedia();
  plant = await buildModelPlant();
  plant.scene.updateMatrixWorld(true);
  plant.scene.traverse((node) => {
    if (node instanceof THREE.InstancedMesh) node.computeBoundingSphere();
  });
  grid = createWalkGrid(BUILDING_BOUNDS);
  cells = createPlantCells(grid, plant.equipment, plant.fixtures);
  cells.readStill();
  cells.readMoving();
}, 30_000);
afterAll(() => vi.unstubAllGlobals());

const poseOf = (view: CloseUpView, way: number, distanceM: number, lens: Lens): CameraPose =>
  framePoint(
    { xM: 0, yM: 0, zM: 0, yawRad: 0, pitchRad: 0 },
    ...lookAt(view, lens.aspect),
    FLOOR_TOP_M,
    { bearingRad: THREE.MathUtils.degToRad(view.bearingDeg + turnAt(way, view)), distanceM: distanceM * nearAt(way), heightM: view.heightM, acrossFrac: 0, capFrac: 0.04 },
    lens,
  );
const machineOf = (node: THREE.Object3D | null): string | null => {
  for (let at = node; at; at = at.parent) if (typeof at.userData.equipmentId === 'string') return at.userData.equipmentId;
  return null;
};

describe('the close-ups', () => {
  it('are there for every line that asks for one, and for no other', () => {
    for (const stage of STAGE_IDS) {
      const asked = (TALKS[`stage-${stage}`] ?? []).flatMap(({ close }) => (close === undefined ? [] : [close]));
      expect(asked, `stage ${stage}`).toEqual(Object.keys(CLOSE_UPS[stage] ?? {}));
    }
    for (const [talk, lines] of Object.entries(TALKS)) if (!talk.startsWith('stage-')) expect(lines.every(({ close }) => close === undefined), talk).toBe(true);
  });

  it('never open a stage, and leave the guide more of the lines than they take', () => {
    for (const stage of STAGE_IDS) {
      const lines = TALKS[`stage-${stage}`] ?? [];
      expect(lines[0]?.close, `stage ${stage}`).toBeUndefined();
      expect(lines.filter(({ close }) => close !== undefined).length, `stage ${stage}`).toBeLessThanOrEqual(lines.length / 2);
    }
  });

  it('last long enough to look at, with every guide and in both languages; a machine that is shown first is where the guide stands already', () => {
    for (const { name, stage, id } of closeUps) {
      const lines = TALKS[`stage-${stage}`] ?? [];
      const n = lines.findIndex(({ close }) => close === id);
      const point = lines[n]?.point;
      if (point !== undefined) {
        const before = lines.slice(0, n).filter((line) => line.point !== undefined).at(-1)?.point;
        const at = (machine: string | undefined) => SHOTS[stage][machine ?? '']?.atM;
        expect(at(point), name).toEqual(at(before));
      }
      for (const guide of GUIDE_IDS) {
        for (const [lang, talks] of Object.entries(RECORDINGS[guide] ?? {})) {
          const made = talks[`stage-${stage}`];
          const endS = made?.startsS[n + 1] ?? made?.lengthS ?? 0;
          expect(endS - (made?.startsS[n] ?? 0) - (point === undefined ? 0 : SHOWN_S), `${name}, ${guide} ${lang}`).toBeGreaterThan(SHORTEST_S);
        }
      }
    }
  });

  it('move slowly, and slower towards the end', () => {
    const { turnDeg } = closeUps[0]?.view as CloseUpView;
    const round = (s: number): number => turnAt(wayAt(s), closeUps[0]?.view as CloseUpView);
    expect(round(0)).toBe(-turnDeg / 2);
    expect(round(1) - round(0)).toBeLessThan(2);
    expect(round(8) - round(7)).toBeLessThan((round(1) - round(0)) / 1.5);
    expect(Math.abs(round(60))).toBeLessThanOrEqual(turnDeg / 2);
    expect(nearAt(wayAt(60))).toBeLessThan(nearAt(wayAt(0)));
  });

  it.each(closeUps)('$name: the machine fills the picture, and nothing stands right before the camera', ({ id, view }) => {
    expect(view.roomM).toBeGreaterThanOrEqual(view.distanceM);
    const item = plant.equipment.find((each) => each.id === id);
    if (!item) throw new Error(`no machine ${id}`);
    const box = new THREE.Box3();
    item.object.traverse((node) => {
      if (node instanceof THREE.InstancedMesh) node.computeBoundingBox();
      if (node instanceof THREE.Mesh) box.expandByObject(node);
    });
    const ray = new THREE.Raycaster();
    const point = new THREE.Vector2();
    const corner = new THREE.Vector3();
    for (const [window, lens, way] of [['a wide window', WIDE, -0.5], ['a wide window', WIDE, 0.4], ['an upright one', UPRIGHT, -0.5], ['an upright one', UPRIGHT, 0.4]] as const) {
      const from = `${window}, ${way} of the way`;
      const distanceM = distanceFor(view.distanceM, view.roomM, lens.aspect);
      const camera = new THREE.PerspectiveCamera(fovFor(lens.aspect), lens.aspect, 0.05, 60);
      const pose = poseOf(view, way, distanceM, lens);
      camera.position.set(pose.xM, pose.yM, pose.zM);
      camera.rotation.set(pose.pitchRad, -pose.yawRad, 0, 'YXZ');
      camera.updateMatrixWorld();
      // How much of the picture above the card the machine's box takes, across or up.
      const seen = new THREE.Box2();
      for (let i = 0; i < 9 * 9 * 5; i++) {
        corner.set(THREE.MathUtils.lerp(box.min.x, box.max.x, (i % 9) / 8), THREE.MathUtils.lerp(box.min.y, box.max.y, Math.floor(i / 81) / 4), THREE.MathUtils.lerp(box.min.z, box.max.z, (Math.floor(i / 9) % 9) / 8)).project(camera);
        if (corner.z < 1) seen.expandByPoint(point.set(THREE.MathUtils.clamp(corner.x, -1, 1), THREE.MathUtils.clamp(corner.y, lens.bottomFrac, 1)));
      }
      const size = seen.getSize(new THREE.Vector2());
      expect(size.x / 2, `${from}: how much of its width`).toBeGreaterThan(0.25);
      expect(Math.max(size.x / 2, size.y / (1 - lens.bottomFrac)), `${from}: how much of the picture it fills`).toBeGreaterThan(0.45);
      expect(Math.abs(seen.getCenter(point).x), `${from}: how far from the middle`).toBeLessThan(0.7);
      const before: string[] = [];
      const rays = 9 * 6;
      for (let i = 0; i < rays; i++) {
        point.set(-0.8 + (1.6 * (i % 9)) / 8, THREE.MathUtils.lerp(lens.bottomFrac + 0.05, 0.85, Math.floor(i / 9) / 5));
        ray.setFromCamera(point, camera);
        ray.far = 0.35 * distanceM;
        const hit = ray.intersectObjects(plant.scene.children, true)[0];
        const machine = hit && (machineOf(hit.object) ?? hit.object.name);
        if (machine !== undefined && ![id, ...PASSING].includes(machine)) before.push(machine);
      }
      expect(before.length / rays, `${from}: what stands before it: ${[...new Set(before)].join(', ')}`).toBeLessThan(0.07);
    }
  });

  it('stay free while the plant runs: nothing drives into the camera, or right before it', () => {
    const hits = new Map<string, number>();
    const ways = closeUps.flatMap(({ name, view }) =>
      [-0.5, 0, 0.5].flatMap((way) => {
        const { xM, yM, zM } = poseOf(view, way, view.distanceM, WIDE);
        const [toXM, overFloorM, toZM] = view.lookM;
        // A third of the way there; what stands there for good was judged above.
        const sight = (): number => grid.clearSight(xM, yM, zM, xM + (toXM - xM) / 3, yM + (overFloorM - yM) / 3, zM + (toZM - zM) / 3);
        return yM > GRID_TOP_M ? [] : [{ name, sight, still: sight() }];
      }),
    );
    expect(ways.length).toBeGreaterThan(40);
    const sim = createSim(plantConfig);
    sim.dispatch({ type: 'setSpeed', speed: 1_000 });
    for (let steps = 0; steps < 900; steps += 1) {
      sim.step(steps % 3 === 0 ? 0.37 : 0.05);
      const snapshot = sim.snapshot();
      for (const item of plant.equipment) item.update(snapshot, 0.05);
      cells.readMoving();
      for (const { name, sight, still } of ways) if (sight() < still) hits.set(name, (hits.get(name) ?? 0) + 1);
    }
    expect([...hits]).toEqual([]);
  }, 60_000);
});

// The guides' places (phase 35, D46), held to the plant as the browser shows it: the floor is free and stays free while the
// forklifts, trucks, pallets and cups go about for a whole day, the guide can walk where they are to walk, and at each place
// the camera sees them with the machine beside them. What a place looks like was judged by eye, from pictures.
import * as THREE from 'three';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { STAGE_IDS, type StageId } from '../../../src/contracts';
import { distanceFor, frameGuide, type CameraPose, type Framing, type Lens } from '../../../src/scene/guide/framing';
import { CAP_TOP_M } from '../../../src/scene/guide/guideSkeleton';
import { SHOTS, walksTo, type ShotView } from '../../../src/scene/guide/shots';
import { BUILDING_BOUNDS, createShell, ROOF_M, type Shell } from '../../../src/scene/hall/shell';
import { FLOOR_TOP_M } from '../../../src/scene/layout';
import { createPlantCells, type PlantCells } from '../../../src/scene/walk/plantCells';
import { createWalkGrid, type WalkGrid } from '../../../src/scene/walk/walkGrid';
import { createSim } from '../../../src/sim';
import { plantConfig } from '../../helpers/plantConfig';
import { stubMatchMedia, stubTheme } from '../browserStubs';
import { buildModelPlant, type TestPlant } from '../walk/plantHelper';

/** A guide is slighter than the inspector, but keeps the same room about them. */
const ROOM_M = 0.3;
/** Longer than this a guide would talk for too long with their back to the viewer. */
const LONGEST_WALK_M = 4.6;
/** The 3D view of a window of 1280 × 720 with the card at its foot, as the places were chosen. */
const LENS: Lens = { tanHalfHeight: Math.tan(THREE.MathUtils.degToRad(23)), aspect: 686 / 531, leftFrac: -1, rightFrac: 1, topFrac: 1, bottomFrac: -1 + (2 * 130) / 531 };
/** Windows from a wide one to a phone's held upright: the narrower, the further back the camera stands. */
const ASPECTS = [16 / 9, 1.1, 0.95, 0.8, 0.7, 390 / 844];
/** To either side of the guide's middle: the head with its cap. */
const HEAD_HALF_M = 0.14;
/** The camera sways this far to either side while the guide talks (guideMode.ts: SWAY_RAD). */
const SWAY_DEG = 1.3;
/** A column that looks narrower than this beside the guide is so far off that it is a thin pale line. */
const THIN_M = 0.04;

interface Place {
  name: string;
  stage: StageId;
  id: string;
  view: ShotView;
  /** From where the guide walks to it: the way in, or the place before. */
  from: readonly [xM: number, zM: number];
}
const places: Place[] = STAGE_IDS.flatMap((stage) => {
  const views = Object.entries(SHOTS[stage]);
  return views.map(([id, view], n) => ({ name: `stage ${stage}, ${id}`, stage, id, view, from: view.fromM ?? views[n - 1]?.[1].atM ?? view.atM }));
});

let plant: TestPlant;
/** The floor with the building's walls and columns, and the plant alone: from outside a camera sees through the walls. */
let grid: WalkGrid;
let open: WalkGrid;
let cells: PlantCells;
/** The sides of the building's columns, by their middle: nothing else of it reaches from the floor to the roof. */
let columns: { xM: number; zM: number; halfM: number }[];
const columnsOf = (shell: Shell): typeof columns => {
  const corners = (shell.object.getObjectByName('building-shell') as THREE.Mesh).geometry.getAttribute('position');
  const [box, corner] = [new THREE.Box3(), new THREE.Vector3()];
  const sides: typeof columns = [];
  for (let first = 0; first < corners.count; first += 4) {
    box.makeEmpty();
    for (let i = first; i < first + 4; i++) box.expandByPoint(corner.fromBufferAttribute(corners, i));
    if (box.max.y - box.min.y > ROOF_M - 0.01) sides.push({ xM: (box.min.x + box.max.x) / 2, zM: (box.min.z + box.max.z) / 2, halfM: Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2 });
  }
  return sides;
};
/** Whether a point is in the hall, or in the row built on to its south. */
const inHall = (xM: number, zM: number): boolean => (zM < 19.9 ? xM > -64.9 && xM < 41.3 && zM > -56.2 : xM > -12.9 && xM < 32.3 && zM < 38.5);

beforeAll(async () => {
  stubTheme();
  stubMatchMedia();
  plant = await buildModelPlant();
  // The reefers' yard too, north of the building: one of the places is there.
  const bounds = { ...BUILDING_BOUNDS, zMinM: -86 };
  grid = createWalkGrid(bounds);
  open = createWalkGrid({ ...bounds, zMaxM: BUILDING_BOUNDS.zMaxM + 3 }); // a camera may look in from the south
  const shell = createShell();
  columns = columnsOf(shell);
  cells = createPlantCells(grid, plant.equipment, [...plant.fixtures, shell.solid]);
  for (const each of [cells, createPlantCells(open, plant.equipment, plant.fixtures)]) {
    each.readStill();
    each.readMoving();
  }
}, 30_000);
afterAll(() => vi.unstubAllGlobals());

const cameraAt = ({ atM: [xM, zM], bearingDeg, distanceM, heightM, acrossFrac, capFrac }: ShotView): CameraPose => {
  const framing: Framing = { bearingRad: THREE.MathUtils.degToRad(bearingDeg), distanceM, heightM, acrossFrac, capFrac };
  return frameGuide({ xM: 0, yM: 0, zM: 0, yawRad: 0, pitchRad: 0 }, xM, zM, FLOOR_TOP_M, framing, LENS);
};

describe('the guides’ places', () => {
  it('are there for every stage; the guide walks into each picture, or on from the place before', () => {
    for (const stage of STAGE_IDS) {
      const views = Object.values(SHOTS[stage]);
      expect(views.length, `stage ${stage}`).toBeGreaterThan(0);
      expect(views[0].fromM, `stage ${stage}: the way in`).not.toBeNull();
    }
  });

  it('walks between neighbours that no cut parts, there and back', () => {
    const place = (fromM: ShotView['fromM']): ShotView => ({ atM: [0, 0], bearingDeg: 0, distanceM: 3, roomM: 3, heightM: 1.4, acrossFrac: 0.4, capFrac: 0.5, fromM });
    const views = { a: place([1, 1]), b: place(null), c: place([2, 2]) };
    expect(walksTo(views, 'a', 'b')).toBe(true);
    expect(walksTo(views, 'b', 'a')).toBe(true);
    expect(walksTo(views, 'b', 'c')).toBe(false);
    expect(walksTo(views, 'c', 'b')).toBe(false);
    expect(walksTo(views, 'a', 'c')).toBe(false);
    expect(walksTo(views, 'a', 'nowhere')).toBe(false);
  });

  it.each(places)('$name: the floor is free, and the way there straight, short and clear', ({ view: { atM }, from }) => {
    expect(grid.fits(atM[0], atM[1], ROOM_M)).toBe(true);
    expect(Math.hypot(atM[0] - from[0], atM[1] - from[1])).toBeLessThanOrEqual(LONGEST_WALK_M);
    expect(grid.clearWalk(from[0], from[1], atM[0], atM[1])).toBe(true);
  });

  it.each(places)('$name: the camera sees the guide from head to knee, however far back a narrow window sends it', ({ view }) => {
    expect(view.roomM).toBeGreaterThanOrEqual(view.distanceM);
    const [xM, zM] = view.atM;
    for (const distanceM of [view.distanceM, view.roomM]) {
      const camera = cameraAt({ ...view, distanceM });
      const seen = inHall(camera.xM, camera.zM) && inHall(xM, zM) ? grid : open;
      for (const heightM of [CAP_TOP_M - 0.1, 1, 0.55]) {
        expect(seen.clearSight(camera.xM, camera.yM, camera.zM, xM, FLOOR_TOP_M + heightM, zM), `${distanceM} m off, ${heightM} m high`).toBeGreaterThan(0.9);
      }
    }
  });

  it.each(places)('$name: no column of the building seems to grow out of the guide’s head, in any window', ({ view }) => {
    expect(columns.length).toBeGreaterThan(200);
    const behind = new Set<string>();
    for (const aspect of ASPECTS) {
      const distanceM = distanceFor(view.distanceM, view.roomM, aspect);
      for (const swayDeg of [-SWAY_DEG, 0, SWAY_DEG]) {
        const camera = cameraAt({ ...view, distanceM, bearingDeg: view.bearingDeg + swayDeg });
        const ahead = [(view.atM[0] - camera.xM) / distanceM, (view.atM[1] - camera.zM) / distanceM];
        for (const { xM, zM, halfM } of columns) {
          const way = [xM - camera.xM, zM - camera.zM];
          const deepM = way[0] * ahead[0] + way[1] * ahead[1];
          if (deepM < distanceM) continue;
          // How wide it looks beside the guide, and how far from the head's middle it stands there.
          const lookM = (halfM * distanceM) / deepM;
          const asideM = (Math.abs(way[0] * ahead[1] - way[1] * ahead[0]) * distanceM) / deepM;
          if (2 * lookM > THIN_M && asideM < HEAD_HALF_M + lookM) behind.add(`the column at ${xM.toFixed(1)}, ${zM.toFixed(1)}`);
        }
      }
    }
    expect([...behind]).toEqual([]);
  });

  it.each(places)('$name: the machine is in the picture, beside the guide', ({ id, view }) => {
    const item = plant.equipment.find((each) => each.id === id);
    if (!item) throw new Error(`no machine ${id}`);
    const pose = cameraAt(view);
    const camera = new THREE.PerspectiveCamera(46, LENS.aspect, 0.1, 400);
    camera.position.set(pose.xM, pose.yM, pose.zM);
    camera.rotation.set(pose.pitchRad, -pose.yawRad, 0, 'YXZ');
    camera.updateMatrixWorld();
    const guide = new THREE.Vector3(view.atM[0], FLOOR_TOP_M + 1.2, view.atM[1]).project(camera);
    item.object.updateWorldMatrix(true, true);
    const box = new THREE.Box3();
    item.object.traverse((node) => {
      if (node instanceof THREE.InstancedMesh) node.computeBoundingBox();
      if (node instanceof THREE.Mesh) box.expandByObject(node);
    });
    const [low, high] = [box.min, box.max];
    const point = new THREE.Vector3();
    let beside = 0;
    for (let i = 0; i < 9 * 9 * 5; i++) {
      point.set(THREE.MathUtils.lerp(low.x, high.x, (i % 9) / 8), THREE.MathUtils.lerp(low.y, high.y, Math.floor(i / 81) / 4), THREE.MathUtils.lerp(low.z, high.z, (Math.floor(i / 9) % 9) / 8)).project(camera);
      // In the picture above the card, and further from the side where the guide stands.
      if (point.z < 1 && Math.abs(point.x) < 0.97 && point.y < 1 && point.y > LENS.bottomFrac && (guide.x - point.x) * Math.sign(guide.x) > 0.25) beside += 1;
    }
    expect(beside).toBeGreaterThan(3);
  });

  it('stay free while the plant runs: no vehicle, pallet, cup or can ever comes across a place or a way', () => {
    const hits = new Map<string, number>();
    const sim = createSim(plantConfig);
    sim.dispatch({ type: 'setSpeed', speed: 1_000 });
    let steps = 0;
    for (; steps < 1_350; steps += 1) {
      sim.step(steps % 3 === 0 ? 0.37 : 0.05);
      const snapshot = sim.snapshot();
      for (const item of plant.equipment) item.update(snapshot, 0.05);
      cells.readMoving();
      for (const { name, from, view } of places) if (!grid.clearWalk(from[0], from[1], view.atM[0], view.atM[1])) hits.set(name, (hits.get(name) ?? 0) + 1);
    }
    expect([...hits]).toEqual([]);
    expect(sim.snapshot().timeS / 86_400 - 7.25).toBeGreaterThan(1); // days since the start: every kind of transport has run
  }, 60_000);
});

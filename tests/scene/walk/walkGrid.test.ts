import { describe, expect, it } from 'vitest';
import { findRoute, routeLengthM } from '../../../src/scene/walk/route';
import { BODY_RADIUS_M, CELL_M, createWalkGrid, NO_OWNER, type PointXZ, type WalkGrid } from '../../../src/scene/walk/walkGrid';

// The floor the QA inspector walks on (phase 33): what stops a body, how it slides along it, what the camera sees past, and
// the way round things.

const ROOM = { xMinM: -10, xMaxM: 10, zMinM: -10, zMaxM: 10 };

/** An empty 20 × 20 m floor, with the boxes given standing on it: x from and to, z from and to, and how high. */
function floor(...boxes: [xMinM: number, xMaxM: number, zMinM: number, zMaxM: number, topM?: number, fromM?: number][]): WalkGrid {
  const grid = createWalkGrid(ROOM);
  for (const [xMinM, xMaxM, zMinM, zMaxM, topM = 3, fromM = 0] of boxes) grid.markBox('still', xMinM, xMaxM, fromM, topM, zMinM, zMaxM, NO_OWNER);
  return grid;
}
const walk = (grid: WalkGrid, from: PointXZ, dxM: number, dzM: number): PointXZ => {
  const at = { ...from };
  grid.move(at, dxM, dzM);
  return at;
};

describe('the walk grid', () => {
  it('stops a body at what stands at its height, not at a floor marking, a pipe bridge or an open floor', () => {
    expect(floor().fits(0, 0)).toBe(true);
    expect(floor([-1, 1, -1, 1]).fits(0, 0)).toBe(false);
    // The zone slabs are 0.04 m high and the markings under 0.1 m; a pallet is 0.144 m.
    expect(floor([-1, 1, -1, 1, 0.1]).fits(0, 0)).toBe(true);
    expect(floor([-1, 1, -1, 1, 0.144]).fits(0, 0)).toBe(false);
    // The pipes cross the walkways at 2.6 m (layout.ts PIPE_BRIDGE_Y_M).
    expect(floor([-1, 1, -1, 1, 2.72, 2.48]).fits(0, 0)).toBe(true);
    expect(floor([-1, 1, -1, 1, 1.21, 0.99]).fits(0, 0)).toBe(false);
  });

  it('counts the floor’s end as a wall', () => {
    expect(floor().fits(9.9, 0)).toBe(false);
    expect(walk(floor(), { xM: 9, zM: 0 }, 5, 0).xM).toBeCloseTo(10 - BODY_RADIUS_M, 2);
  });

  it('keeps a body its radius off a wall, however fast it comes', () => {
    const grid = floor([2, 2.2, -10, 10]);
    for (const dxM of [0.3, 1, 8]) expect(walk(grid, { xM: 1.5, zM: 0 }, dxM, 0).xM).toBeCloseTo(2 - BODY_RADIUS_M, 2);
  });

  it('slides along a wall met at an angle', () => {
    const at = walk(floor([2, 2.4, -10, 10]), { xM: 1.5, zM: 0 }, 2, 2);
    expect(at.xM).toBeCloseTo(2 - BODY_RADIUS_M, 2);
    expect(at.zM).toBeCloseTo(2, 1);
  });

  it('slides round a tank rather than catching on its cells', () => {
    const grid = createWalkGrid(ROOM);
    for (let i = 0; i < 720; i++) grid.markPoint('still', 1.4 * Math.cos((i * Math.PI) / 360), 1, 1.4 * Math.sin((i * Math.PI) / 360), NO_OWNER);
    // Walking at it off its middle: pressed on, they come out on the other side.
    const at = { xM: -4, zM: 1 };
    for (let i = 0; i < 400 && at.xM < 3; i++) {
      grid.move(at, 0.05, 0);
      expect(Math.hypot(at.xM, at.zM)).toBeGreaterThan(1.4 + BODY_RADIUS_M - 1.5 * CELL_M);
    }
    expect(at.xM).toBeGreaterThan(3);
  });

  it('pushes a body aside when something drives onto it, and lets it go when the thing has gone', () => {
    const grid = floor();
    const at = { xM: 0, zM: 0 };
    grid.markBox('moving', -0.6, 0.2, 0, 2, -0.6, 0.6, NO_OWNER);
    grid.move(at, 0, 0);
    expect(grid.fits(at.xM, at.zM, BODY_RADIUS_M - 0.001)).toBe(true);
    expect(at.xM).toBeGreaterThan(0.2);
    grid.clear('moving');
    expect(grid.fits(0, 0)).toBe(true);
  });

  it('finds the nearest free point, and only one that is accepted', () => {
    const grid = floor([-2, 2, -2, 2]);
    const free = grid.nearestFit(1.5, 0, 4);
    expect(free?.xM).toBeGreaterThan(2 + BODY_RADIUS_M - 0.01);
    expect(free?.xM).toBeLessThan(2 + BODY_RADIUS_M + 2 * CELL_M);
    expect(grid.nearestFit(1.5, 0, 6, (xM) => xM < -2)?.xM).toBeLessThan(-2);
    expect(grid.nearestFit(0, 0, 1)).toBeNull();
  });

  it('sees past a pipe and a beam but not through a wall', () => {
    const wall = floor([2, 2.2, -10, 10]);
    expect(wall.clearSight(0, 1.5, 0, 4, 1.5, 0)).toBeGreaterThan(0.4);
    expect(wall.clearSight(0, 1.5, 0, 4, 1.5, 0)).toBeLessThan(0.5);
    expect(floor([2, 2.2, -10, 10, 1.7, 1.45]).clearSight(0, 1.5, 0, 4, 1.5, 0)).toBe(1);
    // Over a machine 1.4 m high, and over everything the grid holds.
    expect(floor([2, 2.6, -10, 10, 1.4]).clearSight(0, 1.6, 0, 4, 2.4, 0)).toBe(1);
    expect(wall.clearSight(0, 4.5, 0, 4, 5, 0)).toBe(1);
  });

  it('knows whose machine is near, and how far off, the still ones before what moves on them', () => {
    const grid = createWalkGrid(ROOM);
    grid.markBox('still', 1, 2, 0, 1, -1, 1, 3);
    grid.markBox('moving', 1, 2, 0.5, 1.2, -1, 1, 9);
    grid.markBox('moving', -3, -2, 0, 1, -1, 1, 7);
    const near = new Map<number, number>();
    grid.ownersNear(0, 0, 1.6, (owner, distanceM) => near.set(owner, distanceM));
    expect([...near.keys()]).toEqual([3]);
    expect(near.get(3)).toBeCloseTo(1, 5);
    near.clear();
    grid.ownersNear(0, 0, 2.5, (owner, distanceM) => near.set(owner, distanceM));
    expect([...near.keys()].sort()).toEqual([3, 7]);
  });
});

describe('the way from one point to another', () => {
  /** Every stretch of the way can be walked. */
  const expectWalkable = (grid: WalkGrid, from: PointXZ, route: readonly PointXZ[]): void => {
    let at = from;
    for (const point of route) {
      expect(grid.clearWalk(at.xM, at.zM, point.xM, point.zM, BODY_RADIUS_M - 0.02), `${at.xM}, ${at.zM} → ${point.xM}, ${point.zM}`).toBe(true);
      at = point;
    }
  };

  it('is a straight line across an open floor', () => {
    expect(findRoute(floor(), { xM: -5, zM: -5 }, [{ xM: 5, zM: 4 }])).toEqual([{ xM: 5, zM: 4 }]);
  });

  it('goes round a wall through its door, in few straight stretches', () => {
    const grid = floor([-0.1, 0.1, -10, 6], [-0.1, 0.1, 7.2, 10]);
    const from = { xM: -5, zM: -5 };
    const to = { xM: 5, zM: -5 };
    const route = findRoute(grid, from, [to]);
    expect(route).not.toBeNull();
    if (!route) return;
    expect(route.at(-1)).toEqual(to);
    expectWalkable(grid, from, route);
    expect(route.length).toBeLessThan(9);
    // By the door the least is 2 × √(5² + 11.3²) = 24.7 m.
    expect(routeLengthM(from, route)).toBeGreaterThan(24.6);
    expect(routeLengthM(from, route)).toBeLessThan(27.5);
  });

  it('keeps an arm’s length off a machine where there is room, and squeezes through where there is not', () => {
    const wide = floor([-1, 1, -1, 1]);
    const round = findRoute(wide, { xM: -4, zM: 0 }, [{ xM: 4, zM: 0 }]);
    // Round the box, not brushing its sides: the nearest it comes is about half a metre.
    let at: PointXZ = { xM: -4, zM: 0 };
    for (const point of round ?? []) {
      expect(wide.clearWalk(at.xM, at.zM, point.xM, point.zM, 0.45)).toBe(true);
      at = point;
    }
    // A passage 0.8 m wide is the only way.
    const narrow = floor([-0.4, 0.4, -10, 0], [-0.4, 0.4, 0.8, 10]);
    const through = findRoute(narrow, { xM: -4, zM: -6 }, [{ xM: 4, zM: -6 }]);
    expect(through).not.toBeNull();
    expectWalkable(narrow, { xM: -4, zM: -6 }, through ?? []);
  });

  it('goes to whichever end is the least walk, with what each costs on top', () => {
    // Behind a wall 8 m long: 9 m to walk, though only 2.5 m off.
    const grid = floor([-0.1, 0.1, -4, 4]);
    const from = { xM: -1.5, zM: 0 };
    const behind = { xM: 1, zM: 0 };
    const beside = { xM: -1.5, zM: 1.5 };
    const endOf = (extraM: number): PointXZ | undefined => findRoute(grid, from, [behind, { ...beside, extraM }])?.at(-1);
    expect(endOf(0)).toEqual(beside);
    expect(endOf(6)).toEqual(beside);
    expect(endOf(10)).toEqual(behind);
    // One that cannot be reached is no way at all.
    const shut = floor([-0.1, 0.1, -10, 10]);
    expect(findRoute(shut, from, [behind, { ...beside, extraM: 10 }])?.at(-1)).toEqual(beside);
  });

  it('is the end itself for one who stands there already, however little room there is', () => {
    const passage = floor([-0.4, 0.4, -10, 0], [-0.4, 0.4, 0.8, 10]);
    const from = { xM: 0.02, zM: 0.42 };
    const end = { xM: 0, zM: 0.4 };
    expect(findRoute(passage, from, [end])).toEqual([end]);
    // Also where another end promises more, straight through a wall.
    const walled = floor([-0.1, 0.1, -10, 10]);
    expect(findRoute(walled, { xM: -2, zM: 0 }, [{ xM: 1, zM: 0 }, { xM: -2, zM: 0, extraM: 7 }])).toEqual([{ xM: -2, zM: 0 }]);
  });

  it('says so when there is no way', () => {
    expect(findRoute(floor([-0.1, 0.1, -10, 10]), { xM: -5, zM: 0 }, [{ xM: 5, zM: 0 }])).toBeNull();
    expect(findRoute(floor(), { xM: -5, zM: 0 }, [])).toBeNull();
  });
});

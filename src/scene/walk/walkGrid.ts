// What stands on the plant's floor, as the QA inspector and their camera meet it (phase 33, D40): a grid of 0.2 m cells,
// each with one bit for every quarter metre of height that something fills. One layer holds what stands still, another
// what moves and is marked again twice a second (plantCells.ts); each cell also knows whose machine it belongs to.
// No three.js here: the walking and the way-finding run in Node for the tests.
import type { RectM } from '../layout';

export const CELL_M = 0.2;
/** Lower than this is floor to a walker: the zone slabs and the markings (under 0.1 m), but not a pallet (0.144 m). */
export const FLOOR_M = 0.12;
export const SLAB_M = 0.25;
/** 16 slabs: up to 4.12 m, over the follow camera's highest point. */
const SLABS = 16;
export const GRID_TOP_M = FLOOR_M + SLABS * SLAB_M;

/** The inspector's body, as a cylinder: 0.56 m across at the shoulders and 1.87 m tall with the hair net and a little room. */
export const BODY_RADIUS_M = 0.28;
const BODY_SLABS = 7;
const BODY_MASK = (1 << BODY_SLABS) - 1;

/** Which layer a mark goes in: what stands still, or what moves. */
export type Layer = 'still' | 'moving';

/** No machine owns the cell. A machine's number is a byte. */
export const NO_OWNER = 0;
export const MAX_OWNERS = 256;

export interface PointXZ {
  xM: number;
  zM: number;
}

export interface WalkGrid {
  readonly bounds: RectM;
  readonly columns: number;
  readonly rows: number;
  /** Empties a layer, its owners too. */
  clear(layer: Layer): void;
  /** Marks the cell and slab a point lies in; `owner` is a machine's number from 1, or NO_OWNER. */
  markPoint(layer: Layer, xM: number, yM: number, zM: number, owner: number): void;
  /** Marks every cell and slab an upright box touches. */
  markBox(layer: Layer, xMinM: number, xMaxM: number, yMinM: number, yMaxM: number, zMinM: number, zMaxM: number, owner: number): void;
  /** Says whose a cell is without filling it: for a machine drawn in another one's mesh. */
  own(xM: number, zM: number, owner: number): void;
  /** Whether a body standing there touches nothing; false outside the grid. */
  fits(xM: number, zM: number, radiusM?: number): boolean;
  /** The nearest point within `withinM` where a body fits and `accept` agrees, or null. */
  nearestFit(xM: number, zM: number, withinM: number, accept?: (xM: number, zM: number) => boolean): PointXZ | null;
  /** Moves a body from `at` by (dxM, dzM), sliding along whatever is in the way; writes where it ends into `at`. */
  move(at: PointXZ, dxM: number, dzM: number): void;
  /** Whether a body can walk straight from one point to the other. */
  clearWalk(fromXM: number, fromZM: number, toXM: number, toZM: number, radiusM?: number): boolean;
  /** How much of the way from one point to the other a camera sees free, 0 to 1. Thin things, a pipe or a beam, do not count. */
  clearSight(fromXM: number, fromYM: number, fromZM: number, toXM: number, toYM: number, toZM: number): number;
  /** Calls `each` for every machine with a cell within `withinM`, with how far off its nearest cell is, and that cell's middle. */
  ownersNear(xM: number, zM: number, withinM: number, each: (owner: number, distanceM: number, cellXM: number, cellZM: number) => void): void;
  /** For the way-finding: whether something fills the cell at a walker's height. */
  blocked(column: number, row: number): boolean;
  columnOf(xM: number): number;
  rowOf(zM: number): number;
  /** A cell's middle. */
  xOf(column: number): number;
  zOf(row: number): number;
}

const slabOf = (yM: number): number => Math.floor((yM - FLOOR_M) / SLAB_M);

/** A step is walked in pieces no longer than this, so a fast stride on a slow frame cannot pass through a wall. */
const MAX_PIECE_M = 0.1;
/** Pushes out of what it overlaps, deepest first: a corner takes two, a niche a few more. */
const MAX_PUSHES = 6;
/** A push ends this far off the cell, so rounding does not leave the two touching. */
const SKIN_M = 1e-4;
/** A camera's sight is tried this often along the way, and this far to either side of it. */
const SIGHT_STEP_M = 0.1;
const SIGHT_HALF_M = 0.12;

export function createWalkGrid(bounds: RectM): WalkGrid {
  const columns = Math.ceil((bounds.xMaxM - bounds.xMinM) / CELL_M);
  const rows = Math.ceil((bounds.zMaxM - bounds.zMinM) / CELL_M);
  const filled: Record<Layer, Uint16Array> = { still: new Uint16Array(columns * rows), moving: new Uint16Array(columns * rows) };
  const owners: Record<Layer, Uint8Array> = { still: new Uint8Array(columns * rows), moving: new Uint8Array(columns * rows) };
  const { still, moving } = filled;

  const columnOf = (xM: number): number => Math.floor((xM - bounds.xMinM) / CELL_M);
  const rowOf = (zM: number): number => Math.floor((zM - bounds.zMinM) / CELL_M);
  const xOf = (column: number): number => bounds.xMinM + (column + 0.5) * CELL_M;
  const zOf = (row: number): number => bounds.zMinM + (row + 0.5) * CELL_M;
  const inside = (column: number, row: number): boolean => column >= 0 && column < columns && row >= 0 && row < rows;
  /** Outside the grid counts as filled: nobody walks off the plant. */
  const blocked = (column: number, row: number): boolean => {
    if (!inside(column, row)) return true;
    const cell = row * columns + column;
    return ((still[cell] | moving[cell]) & BODY_MASK) !== 0;
  };

  /** Distance from a point to a cell's square, squared; 0 inside it. */
  const cellDistanceSq = (xM: number, zM: number, column: number, row: number): number => {
    const leftM = bounds.xMinM + column * CELL_M;
    const topM = bounds.zMinM + row * CELL_M;
    const dxM = Math.max(leftM - xM, 0, xM - leftM - CELL_M);
    const dzM = Math.max(topM - zM, 0, zM - topM - CELL_M);
    return dxM * dxM + dzM * dzM;
  };

  const fits = (xM: number, zM: number, radiusM = BODY_RADIUS_M): boolean => {
    const reachSq = radiusM * radiusM;
    for (let row = rowOf(zM - radiusM); row <= rowOf(zM + radiusM); row++) {
      for (let column = columnOf(xM - radiusM); column <= columnOf(xM + radiusM); column++) {
        if (blocked(column, row) && cellDistanceSq(xM, zM, column, row) < reachSq) return false;
      }
    }
    return true;
  };

  /** Pushes a body out of whatever it overlaps; false if it still overlaps something after MAX_PUSHES. */
  const pushOut = (at: PointXZ): boolean => {
    for (let push = 0; push < MAX_PUSHES; push++) {
      let deepestM = 0;
      let pushXM = 0;
      let pushZM = 0;
      for (let row = rowOf(at.zM - BODY_RADIUS_M); row <= rowOf(at.zM + BODY_RADIUS_M); row++) {
        for (let column = columnOf(at.xM - BODY_RADIUS_M); column <= columnOf(at.xM + BODY_RADIUS_M); column++) {
          if (!blocked(column, row)) continue;
          const leftM = bounds.xMinM + column * CELL_M;
          const topM = bounds.zMinM + row * CELL_M;
          // From the cell's nearest point to the body's middle; inside the cell, out by its nearest side.
          const offXM = at.xM - Math.min(Math.max(at.xM, leftM), leftM + CELL_M);
          const offZM = at.zM - Math.min(Math.max(at.zM, topM), topM + CELL_M);
          const offM = Math.hypot(offXM, offZM);
          if (offM > 0) {
            const depthM = BODY_RADIUS_M - offM;
            if (depthM <= deepestM) continue;
            deepestM = depthM;
            pushXM = (offXM / offM) * depthM;
            pushZM = (offZM / offM) * depthM;
          } else {
            const west = at.xM - leftM;
            const north = at.zM - topM;
            const nearestM = Math.min(west, CELL_M - west, north, CELL_M - north);
            const depthM = BODY_RADIUS_M + nearestM;
            if (depthM <= deepestM) continue;
            deepestM = depthM;
            pushXM = nearestM === west ? -depthM : nearestM === CELL_M - west ? depthM : 0;
            pushZM = pushXM !== 0 ? 0 : nearestM === north ? -depthM : depthM;
          }
        }
      }
      if (deepestM === 0) return true;
      const scale = (deepestM + SKIN_M) / deepestM;
      at.xM += pushXM * scale;
      at.zM += pushZM * scale;
    }
    return fits(at.xM, at.zM, BODY_RADIUS_M - SKIN_M);
  };

  const nearestFit = (xM: number, zM: number, withinM: number, accept?: (xM: number, zM: number) => boolean): PointXZ | null => {
    if (fits(xM, zM) && (accept?.(xM, zM) ?? true)) return { xM, zM };
    const column = columnOf(xM);
    const row = rowOf(zM);
    const reach = Math.ceil(withinM / CELL_M);
    let best: PointXZ | null = null;
    let bestSq = withinM * withinM;
    // Ring after ring of cells: once a ring lies wholly further than the best found, no later one can be nearer.
    for (let ring = 0; ring <= reach && (ring - 1) * CELL_M * ((ring - 1) * CELL_M) <= bestSq; ring++) {
      for (let dr = -ring; dr <= ring; dr++) {
        const step = Math.abs(dr) === ring ? 1 : 2 * ring;
        for (let dc = -ring; dc <= ring; dc += Math.max(1, step)) {
          const atXM = bounds.xMinM + (column + dc + 0.5) * CELL_M;
          const atZM = bounds.zMinM + (row + dr + 0.5) * CELL_M;
          const sq = (atXM - xM) ** 2 + (atZM - zM) ** 2;
          if (sq >= bestSq || !fits(atXM, atZM) || !(accept?.(atXM, atZM) ?? true)) continue;
          best = { xM: atXM, zM: atZM };
          bestSq = sq;
        }
      }
    }
    return best;
  };

  return {
    bounds,
    columns,
    rows,
    clear(layer) {
      filled[layer].fill(0);
      owners[layer].fill(NO_OWNER);
    },
    markPoint(layer, xM, yM, zM, owner) {
      const slab = slabOf(yM);
      if (slab < 0 || slab >= SLABS) return;
      const column = columnOf(xM);
      const row = rowOf(zM);
      if (!inside(column, row)) return;
      const cell = row * columns + column;
      filled[layer][cell] |= 1 << slab;
      if (owner !== NO_OWNER && slab < BODY_SLABS) owners[layer][cell] = owner;
    },
    markBox(layer, xMinM, xMaxM, yMinM, yMaxM, zMinM, zMaxM, owner) {
      const low = Math.max(0, slabOf(yMinM));
      const high = Math.min(SLABS - 1, slabOf(yMaxM));
      if (yMaxM < FLOOR_M || low > high) return;
      const mask = ((1 << (high + 1)) - 1) & ~((1 << low) - 1);
      const lastColumn = Math.min(columns - 1, columnOf(xMaxM));
      const lastRow = Math.min(rows - 1, rowOf(zMaxM));
      const cells = filled[layer];
      for (let row = Math.max(0, rowOf(zMinM)); row <= lastRow; row++) {
        for (let column = Math.max(0, columnOf(xMinM)); column <= lastColumn; column++) {
          const cell = row * columns + column;
          cells[cell] |= mask;
          if (owner !== NO_OWNER && low < BODY_SLABS) owners[layer][cell] = owner;
        }
      }
    },
    own(xM, zM, owner) {
      const column = columnOf(xM);
      const row = rowOf(zM);
      if (inside(column, row)) owners.still[row * columns + column] = owner;
    },
    fits,
    nearestFit,
    move(at, dxM, dzM) {
      const pieces = Math.max(1, Math.ceil(Math.hypot(dxM, dzM) / MAX_PIECE_M));
      for (let i = 0; i < pieces; i++) {
        const fromXM = at.xM;
        const fromZM = at.zM;
        at.xM += dxM / pieces;
        at.zM += dzM / pieces;
        if (pushOut(at)) continue;
        // Wedged: stay where the piece began, unless something has moved onto the body there too.
        at.xM = fromXM;
        at.zM = fromZM;
        if (!fits(fromXM, fromZM, BODY_RADIUS_M - 2 * SKIN_M)) {
          const free = nearestFit(fromXM, fromZM, 3);
          if (free) Object.assign(at, free);
        }
        return;
      }
    },
    clearWalk(fromXM, fromZM, toXM, toZM, radiusM = BODY_RADIUS_M) {
      const steps = Math.max(1, Math.ceil(Math.hypot(toXM - fromXM, toZM - fromZM) / (CELL_M / 2)));
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        if (!fits(fromXM + t * (toXM - fromXM), fromZM + t * (toZM - fromZM), radiusM)) return false;
      }
      return true;
    },
    clearSight(fromXM, fromYM, fromZM, toXM, toYM, toZM) {
      const steps = Math.max(1, Math.ceil(Math.hypot(toXM - fromXM, toYM - fromYM, toZM - fromZM) / SIGHT_STEP_M));
      for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const slab = slabOf(fromYM + t * (toYM - fromYM));
        if (slab >= SLABS) return 1; // over everything the grid holds
        if (slab < 0) return (i - 1) / steps;
        const xM = fromXM + t * (toXM - fromXM);
        const zM = fromZM + t * (toZM - fromZM);
        for (let corner = 0; corner < 4; corner++) {
          const column = columnOf(xM + (corner & 1 ? SIGHT_HALF_M : -SIGHT_HALF_M));
          const row = rowOf(zM + (corner & 2 ? SIGHT_HALF_M : -SIGHT_HALF_M));
          if (!inside(column, row)) return (i - 1) / steps;
          const cell = row * columns + column;
          // Solid is three slabs on end round this height: a wall, a tank or a machine, not a pipe or a rack's beam.
          const mask = (still[cell] | moving[cell]) << 2;
          if (((mask >> slab) & 7) === 7 || ((mask >> (slab + 1)) & 7) === 7 || ((mask >> (slab + 2)) & 7) === 7) return (i - 1) / steps;
        }
      }
      return 1;
    },
    ownersNear(xM, zM, withinM, each) {
      nearestSqOf.fill(Infinity);
      let highest = 0;
      for (let row = Math.max(0, rowOf(zM - withinM)); row <= Math.min(rows - 1, rowOf(zM + withinM)); row++) {
        for (let column = Math.max(0, columnOf(xM - withinM)); column <= Math.min(columns - 1, columnOf(xM + withinM)); column++) {
          const cell = row * columns + column;
          const owner = owners.still[cell] || owners.moving[cell];
          if (owner === NO_OWNER) continue;
          const sq = cellDistanceSq(xM, zM, column, row);
          if (sq >= nearestSqOf[owner]) continue;
          nearestSqOf[owner] = sq;
          nearestCellOf[owner] = cell;
          if (owner > highest) highest = owner;
        }
      }
      for (let owner = 1; owner <= highest; owner++) {
        const distanceM = Math.sqrt(nearestSqOf[owner]);
        const cell = nearestCellOf[owner];
        if (distanceM <= withinM) each(owner, distanceM, xOf(cell % columns), zOf(Math.floor(cell / columns)));
      }
    },
    blocked,
    columnOf,
    rowOf,
    xOf,
    zOf,
  };
}

/** Working room for ownersNear: each machine's nearest cell, so a call allocates nothing. */
const nearestSqOf = new Float64Array(MAX_OWNERS);
const nearestCellOf = new Int32Array(MAX_OWNERS);

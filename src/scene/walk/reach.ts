// Where the inspector can get to, and where they stand to look at a machine (phase 33, D40). No three.js here.
import { CELL_M, type PointXZ, type WalkGrid } from './walkGrid';

/** Near enough to look at a machine: two steps, as the fermentation tanks stand that far behind their pipes. */
export const REACH_M = 2.2;
/** An arm's length from the machine is the best place to stand, with this much room round the body where there is. */
const STAND_OFF_M = 0.75;
const ROOM_M = 0.5;
/** What a place costs, in metres of distance from the machine's label: each metre off the best stand-off, and no room. */
const STAND_OFF_COST = 3;
const NO_ROOM_COST_M = 1.2;
/** The largest machines' labels, over the racks and the quarantine hall, lie this far from the aisle beside them at most. */
const SEARCH_M = 14;

/** Every cell a body can walk to from `start`, 1 where it can, over what the grid holds now. */
export function reachableCells(grid: WalkGrid, start: PointXZ): Uint8Array {
  const { columns, rows } = grid;
  const reached = new Uint8Array(columns * rows);
  const waiting = [grid.rowOf(start.zM) * columns + grid.columnOf(start.xM)];
  reached[waiting[0]] = 1;
  const visit = (column: number, row: number): void => {
    if (column < 0 || column >= columns || row < 0 || row >= rows) return;
    const cell = row * columns + column;
    if (reached[cell] === 1 || !grid.fits(grid.xOf(column), grid.zOf(row))) return;
    reached[cell] = 1;
    waiting.push(cell);
  };
  for (let cell = waiting.pop(); cell !== undefined; cell = waiting.pop()) {
    const column = cell % columns;
    const row = Math.floor(cell / columns);
    visit(column + 1, row);
    visit(column - 1, row);
    visit(column, row + 1);
    visit(column, row - 1);
  }
  return reached;
}

/** Whether `reached` (reachableCells) holds the cell a point lies in. */
export const isReached = (grid: WalkGrid, reached: Uint8Array, xM: number, zM: number): boolean => {
  const column = grid.columnOf(xM);
  const row = grid.rowOf(zM);
  return column >= 0 && column < grid.columns && row >= 0 && row < grid.rows && reached[row * grid.columns + column] === 1;
};

/** A place to stand at, and what it costs against another: metres from the machine's label, and more for a poor stand-off. */
export interface StandingSpot extends PointXZ {
  costM: number;
}

/** Which side of the label a place is on: east, west, south or north. */
const sideOf = (dxM: number, dzM: number): number => (Math.abs(dxM) > Math.abs(dzM) ? (dxM > 0 ? 0 : 1) : dzM > 0 ? 2 : 3);

/**
 * Where to stand to look at the machine that owns cells as `owner`: somewhere a body can get to, an arm's length off the
 * machine's nearest cell, as near its label at `anchor` as there is. The best place on each side of the label, the best of
 * all first, but only sides that cost `withinM` more than that at most; empty if no place is within reach of the machine.
 */
export function standingSpots(grid: WalkGrid, reached: Uint8Array, owner: number, anchor: PointXZ, withinM: number): StandingSpot[] {
  const middleColumn = grid.columnOf(anchor.xM);
  const middleRow = grid.rowOf(anchor.zM);
  /** The machine's nearest cell from the place looked at now. */
  const near = { offM: Infinity };
  const measure = (whose: number, distanceM: number): void => {
    if (whose === owner) near.offM = distanceM;
  };
  const best: (StandingSpot | null)[] = [null, null, null, null];
  let leastM = Infinity;
  // Ring after ring of cells round the label, until a ring's nearest cell alone costs too much.
  for (let ring = 0; ring * CELL_M <= Math.min(SEARCH_M, leastM + withinM + CELL_M); ring++) {
    for (let dr = -ring; dr <= ring; dr++) {
      const step = Math.abs(dr) === ring || ring === 0 ? 1 : 2 * ring;
      for (let dc = -ring; dc <= ring; dc += step) {
        const column = middleColumn + dc;
        const row = middleRow + dr;
        if (column < 0 || column >= grid.columns || row < 0 || row >= grid.rows || reached[row * grid.columns + column] !== 1) continue;
        const xM = grid.xOf(column);
        const zM = grid.zOf(row);
        const labelM = Math.hypot(xM - anchor.xM, zM - anchor.zM);
        const side = sideOf(xM - anchor.xM, zM - anchor.zM);
        const tooMuchM = Math.min(best[side]?.costM ?? Infinity, leastM + withinM);
        if (labelM >= tooMuchM) continue;
        near.offM = Infinity;
        grid.ownersNear(xM, zM, REACH_M, measure);
        if (near.offM === Infinity) continue;
        const costM = labelM + STAND_OFF_COST * Math.abs(near.offM - STAND_OFF_M) + (grid.fits(xM, zM, ROOM_M) ? 0 : NO_ROOM_COST_M);
        if (costM >= tooMuchM) continue;
        best[side] = { xM, zM, costM };
        leastM = Math.min(leastM, costM);
      }
    }
  }
  return best.filter((spot) => spot !== null).filter(({ costM }) => costM <= leastM + withinM).sort((a, b) => a.costM - b.costM);
}

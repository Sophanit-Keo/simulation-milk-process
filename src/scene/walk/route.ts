// The way from where the inspector stands to a point (phase 33, D40): A* over the walk grid's cells, eight ways, staying
// an arm's length off the machines where there is room, then pulled straight between its corners.
import { BODY_RADIUS_M, CELL_M, type PointXZ, type WalkGrid } from './walkGrid';

/** With this much room round the middle nobody brushes past a machine; a narrower passage costs more, not nothing. */
const EASY_RADIUS_M = 0.55;
const NARROW_COST = 2.4;
const DIAGONAL = Math.SQRT2;
/** Columns and rows of a cell's eight neighbours, the straight four first. */
const STEPS: readonly (readonly [column: number, row: number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** What a cell is to a walker: not looked at yet, no room, room to squeeze through, room to spare. */
const UNKNOWN = 0;
const NO_ROOM = 1;
const NARROW = 2;
const EASY = 3;

/** A point to walk to, and what ending there costs on top of the way, in metres walked, if another would be better. */
export interface RouteEnd extends PointXZ {
  extraM?: number;
}

/**
 * The way from `from` to whichever of `ends` takes the least walking, each one's `extraM` counted, as points to walk to in
 * turn: `from` left out and the end last; null if there is no way to any. All must be points where a body fits
 * (WalkGrid.nearestFit).
 */
export function findRoute(grid: WalkGrid, from: PointXZ, ends: readonly RouteEnd[]): PointXZ[] | null {
  // Nothing is nearer than straight through: if the end that promises most is a clear walk away, no other can beat it.
  let first: PointXZ | null = null;
  let leastM = Infinity;
  for (const { xM, zM, extraM = 0 } of ends) {
    const promiseM = Math.hypot(xM - from.xM, zM - from.zM) + extraM;
    if (promiseM >= leastM) continue;
    leastM = promiseM;
    first = { xM, zM };
  }
  if (!first) return null;
  if (grid.clearWalk(from.xM, from.zM, first.xM, first.zM, EASY_RADIUS_M)) return [first];
  const { columns, rows } = grid;
  const start = grid.rowOf(from.zM) * columns + grid.columnOf(from.xM);
  const goals = ends.map(({ xM, zM, extraM = 0 }) => {
    const column = grid.columnOf(xM);
    const row = grid.rowOf(zM);
    return { cell: row * columns + column, column, row, extra: extraM / CELL_M };
  });
  const room = new Uint8Array(columns * rows);
  const cost = new Float32Array(columns * rows).fill(Infinity);
  const cameFrom = new Int32Array(columns * rows).fill(-1);
  const done = new Uint8Array(columns * rows);

  const roomAt = (cell: number): number => {
    if (room[cell] !== UNKNOWN) return room[cell];
    const xM = grid.xOf(cell % columns);
    const zM = grid.zOf(Math.floor(cell / columns));
    room[cell] = grid.fits(xM, zM, EASY_RADIUS_M) ? EASY : grid.fits(xM, zM) ? NARROW : NO_ROOM;
    return room[cell];
  };
  // The start and the ends are free at their exact points, if not at their cells' middles.
  for (const cell of [start, ...goals.map((goal) => goal.cell)]) if (roomAt(cell) === NO_ROOM) room[cell] = NARROW;
  /** The least it can still cost: straight and diagonal steps to an end with nothing in the way. */
  const left = (cell: number): number => {
    const column = cell % columns;
    const row = Math.floor(cell / columns);
    let least = Infinity;
    for (let i = 0; i < goals.length; i++) {
      const dc = Math.abs(column - goals[i].column);
      const dr = Math.abs(row - goals[i].row);
      least = Math.min(least, Math.max(dc, dr) + (DIAGONAL - 1) * Math.min(dc, dr) + goals[i].extra);
    }
    return least;
  };

  const queue = createQueue();
  cost[start] = 0;
  queue.push(start, left(start));
  while (queue.size > 0) {
    const item = queue.pop();
    // An end is reached twice: as a cell to walk on from, then, once its extra is the least left to pay, for good.
    if (item < 0) return straighten(grid, from, ends[-item - 1], cells(cameFrom, goals[-item - 1].cell));
    const cell = item;
    if (done[cell] === 1) continue;
    done[cell] = 1;
    for (let i = 0; i < goals.length; i++) if (goals[i].cell === cell) queue.push(-i - 1, cost[cell] + goals[i].extra);
    const column = cell % columns;
    const row = Math.floor(cell / columns);
    for (let i = 0; i < STEPS.length; i++) {
      const [dc, dr] = STEPS[i];
      const nextColumn = column + dc;
      const nextRow = row + dr;
      if (nextColumn < 0 || nextColumn >= columns || nextRow < 0 || nextRow >= rows) continue;
      const next = nextRow * columns + nextColumn;
      if (done[next] === 1) continue;
      const nextRoom = roomAt(next);
      if (nextRoom === NO_ROOM) continue;
      // No cutting across a corner that the body would catch on.
      if (dc !== 0 && dr !== 0 && (roomAt(row * columns + nextColumn) === NO_ROOM || roomAt(nextRow * columns + column) === NO_ROOM)) continue;
      const through = cost[cell] + (dc !== 0 && dr !== 0 ? DIAGONAL : 1) * (nextRoom === EASY ? 1 : NARROW_COST);
      if (through >= cost[next]) continue;
      cost[next] = through;
      cameFrom[next] = cell;
      queue.push(next, through + left(next));
    }
  }
  return null;
}

/** The length of a way from `from` through its points. */
export function routeLengthM(from: PointXZ, route: readonly PointXZ[], fromIndex = 0): number {
  let lengthM = 0;
  let xM = from.xM;
  let zM = from.zM;
  for (let i = fromIndex; i < route.length; i++) {
    lengthM += Math.hypot(route[i].xM - xM, route[i].zM - zM);
    xM = route[i].xM;
    zM = route[i].zM;
  }
  return lengthM;
}

function cells(cameFrom: Int32Array, goal: number): number[] {
  const found: number[] = [];
  for (let cell = goal; cell >= 0; cell = cameFrom[cell]) found.push(cell);
  return found.reverse();
}

/** Drops every point the walker can pass straight by: with room to spare where there is, else just past. */
function straighten(grid: WalkGrid, from: PointXZ, to: PointXZ, found: readonly number[]): PointXZ[] {
  if (found.length < 2) return [{ xM: to.xM, zM: to.zM }]; // they stand in its cell already
  const points = found.map((cell): PointXZ => ({ xM: grid.xOf(cell % grid.columns), zM: grid.zOf(Math.floor(cell / grid.columns)) }));
  points[0] = from;
  points[points.length - 1] = { xM: to.xM, zM: to.zM };
  const route: PointXZ[] = [];
  let at = 0;
  while (at < points.length - 1) {
    let next = at + 1;
    // Doubling strides, then back: a way of hundreds of cells needs a few dozen looks, not thousands.
    const seen = (i: number): boolean => {
      const easy = points.slice(at, i + 1).every((point) => grid.fits(point.xM, point.zM, EASY_RADIUS_M));
      return grid.clearWalk(points[at].xM, points[at].zM, points[i].xM, points[i].zM, easy ? EASY_RADIUS_M : BODY_RADIUS_M);
    };
    let stride = 2;
    while (at + stride < points.length && seen(at + stride)) {
      next = at + stride;
      stride *= 2;
    }
    for (let last = Math.min(points.length - 1, at + stride - 1); last > next; ) {
      const middle = Math.ceil((next + last) / 2);
      if (seen(middle)) next = middle;
      else last = middle - 1;
    }
    route.push({ ...points[next] });
    at = next;
  }
  return route;
}

/** A binary heap of cells, the least cost out first. */
function createQueue(): { readonly size: number; push(cell: number, cost: number): void; pop(): number } {
  const items: number[] = [];
  const costs: number[] = [];
  return {
    get size() {
      return items.length;
    },
    push(cell, cost) {
      let i = items.length;
      items.push(cell);
      costs.push(cost);
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (costs[parent] <= cost) break;
        items[i] = items[parent];
        costs[i] = costs[parent];
        i = parent;
      }
      items[i] = cell;
      costs[i] = cost;
    },
    pop() {
      const top = items[0];
      const cell = items.pop() as number;
      const cost = costs.pop() as number;
      const count = items.length;
      if (count === 0) return top;
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= count) break;
        if (child + 1 < count && costs[child + 1] < costs[child]) child++;
        if (costs[child] >= cost) break;
        items[i] = items[child];
        costs[i] = costs[child];
        i = child;
      }
      items[i] = cell;
      costs[i] = cost;
      return top;
    },
  };
}

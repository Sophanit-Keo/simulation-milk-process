import { describe, expect, it } from 'vitest';
import { reachableCells, standingSpots } from '../../../src/scene/walk/reach';
import { createWalkGrid, NO_OWNER, type PointXZ, type WalkGrid } from '../../../src/scene/walk/walkGrid';

// Where the QA inspector stands to look at a machine (phase 33, D40): the best place on each side of its label.

const MACHINE = 7;
const LABEL: PointXZ = { xM: 0, zM: 0 };

/** A 20 × 20 m floor with one machine in its middle, 2 m wide and 4 m long, and the walls given: x from and to, z from and to. */
function hall(...walls: [xMinM: number, xMaxM: number, zMinM: number, zMaxM: number][]): WalkGrid {
  const grid = createWalkGrid({ xMinM: -10, xMaxM: 10, zMinM: -10, zMaxM: 10 });
  grid.markBox('still', -1, 1, 0, 2, -2, 2, MACHINE);
  for (const [xMinM, xMaxM, zMinM, zMaxM] of walls) grid.markBox('still', xMinM, xMaxM, 0, 3, zMinM, zMaxM, NO_OWNER);
  return grid;
}
const spotsIn = (grid: WalkGrid, withinM: number) => standingSpots(grid, reachableCells(grid, { xM: 5, zM: 8 }), MACHINE, LABEL, withinM);
const sidesOf = (spots: readonly PointXZ[]): string[] => spots.map(({ xM, zM }) => (Math.abs(xM) > Math.abs(zM) ? (xM > 0 ? 'east' : 'west') : zM > 0 ? 'south' : 'north'));

describe('where to stand to look at a machine', () => {
  it('is an arm’s length off it, as near its label as there is, on each side of it, the best first', () => {
    const spots = spotsIn(hall(), 10);
    // Its long sides are 1 m from the label and its ends 2 m: an arm's length more to stand at.
    expect(sidesOf(spots.slice(0, 2)).sort()).toEqual(['east', 'west']);
    expect(sidesOf(spots.slice(2)).sort()).toEqual(['north', 'south']);
    spots.forEach(({ xM, zM }, i) => expect(Math.hypot(xM, zM)).toBeLessThan(i < 2 ? 2 : 3));
    for (const { xM, zM } of spots) {
      const offM = Math.hypot(Math.max(0, Math.abs(xM) - 1), Math.max(0, Math.abs(zM) - 2));
      expect(offM).toBeGreaterThan(0.6);
      expect(offM).toBeLessThan(0.95);
    }
  });

  it('is the best of all alone, or the sides nearly as good too, as asked', () => {
    expect(spotsIn(hall(), 0)).toHaveLength(1);
    expect(sidesOf(spotsIn(hall(), 0.6)).sort()).toEqual(['east', 'west']);
  });

  it('is never where nobody can get to', () => {
    // A wall right along the west side, and a yard round the north end with no way in.
    const spots = spotsIn(hall([-1.4, -1.2, -10, 10], [1, 6, -1.2, -1], [6, 6.2, -10, -1]), 10);
    expect(sidesOf(spots)).toEqual(['east', 'south']);
    // Walled in all round, the machine is out of reach.
    expect(spotsIn(hall([-5, 5, -5.2, -5], [-5, 5, 5, 5.2], [-5.2, -5, -5, 5], [5, 5.2, -5, 5]), 10)).toEqual([]);
  });
});

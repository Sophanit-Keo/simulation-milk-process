// Where the guide stands at each stage, one place for each machine shown, and the camera's view of them there (phase 35, D46).
// They were found with the plant's own shape: the floor is free, no forklift, truck or pallet ever crosses it, and the
// camera sees the guide and the machine beside them. To a place near the one before the guide walks, straight; to one
// further off the picture cuts, and they walk the last steps into it. tests/scene/guide/shots.test.ts holds them to that.
import type { StageId } from '../../contracts';

export interface ShotView {
  atM: readonly [xM: number, zM: number];
  /** Where the camera stands, seen from the guide: degrees clockwise from north, so 180 is south of them, looking north. */
  bearingDeg: number;
  distanceM: number;
  /** How far back it can go in a narrow window, with nothing in between. */
  roomM: number;
  /** Over the floor. */
  heightM: number;
  /** Where the guide stands across the picture: −1 its left edge, 1 its right edge. The machine is on the other side. */
  acrossFrac: number;
  /** How high the point just over the cap is: −1 the picture's foot, 1 its top edge. Lower for a tall machine. */
  capFrac: number;
  /** From here the guide walks into the picture, straight; null: they come from the place before, and the camera with them. */
  fromM: readonly [xM: number, zM: number] | null;
}

/** A stage's views by the machine's id, in the order they are shown; the first is the one the guide comes into. */
export type Shot = Readonly<Record<string, ShotView>>;

/** Whether the guide walks from one machine's place to another's, there or back: they are neighbours, and no cut parts them. */
export function walksTo(views: Shot, fromId: string, toId: string): boolean {
  const ids = Object.keys(views);
  const [from, to] = [ids.indexOf(fromId), ids.indexOf(toId)];
  const later = views[ids[Math.max(from, to)] ?? ''];
  return from >= 0 && to >= 0 && Math.abs(from - to) === 1 && later?.fromM === null;
}

type PointM = readonly [xM: number, zM: number];
const view = (atM: PointM, bearingDeg: number, distanceM: number, roomM: number, heightM: number, acrossFrac: number, capFrac: number, fromM: PointM | null = null): ShotView => ({ atM, bearingDeg, distanceM, roomM, heightM, acrossFrac, capFrac, fromM });

export const SHOTS: Readonly<Record<StageId, Shot>> = {
  1: {
    'silo-a': view([-45.5, -6.5], 165, 2.9, 4.3, 1.4, 0.46, 0.1, [-48.69, -7.66]),
    'separator': view([-49.5, -12.5], 180, 2.9, 5.9, 1.4, 0.46, 0.62, [-51.6, -12.5]),
    'standardization-skid': view([-49.5, -12.5], 165, 2.9, 5.9, 1.4, -0.46, 0.62),
  },
  2: {
    'plate-heat-exchanger': view([-27.5, -11], 195, 2.9, 5.9, 1.4, 0.46, 0.36, [-30.44, -12.7]),
    'deaerator': view([-27.5, -11], 180, 2.9, 5.9, 1.4, -0.46, 0.1),
  },
  3: {
    'homogenizer': view([-18, -12.5], 180, 2.9, 5.9, 1.9, 0.46, 0.62, [-20.07, -11.75]),
  },
  4: {
    'steam-injector': view([-15, -12], 225, 2.9, 5.9, 1.4, 0.46, 0.36, [-11.81, -13.16]),
    'holding-tube': view([-15, -12], 225, 2.9, 5.9, 1.4, 0.46, 0.1),
    'divert-valve': view([-13, -17], 315, 2.9, 3.8, 1.4, -0.46, 0.1, [-13.36, -14.93]),
  },
  5: {
    'flash-vessel': view([-10, -6], 225, 2.9, 5.9, 1.4, 0.46, 0.1, [-10.59, -9.35]),
    'tubular-cooler': view([-7.5, -7.5], 225, 2.9, 5.9, 1.9, 0.46, 0.62),
  },
  6: {
    'aseptic-tank': view([3.5, -9], 150, 2.9, 5.9, 1.4, -0.46, 0.1, [5.69, -11.6]),
  },
  7: {
    'filler-a': view([25.5, -15.5], 165, 3.7, 4.1, 1.4, 0.46, 0.1, [22.15, -16.09]),
  },
  8: {
    'tray-shrink-tunnel': view([36.5, 9.5], 165, 2.9, 5.9, 1.4, 0.46, 0.62, [37.09, 6.15]),
    'palletizer': view([27, 21], 225, 2.9, 5.5, 1.4, 0.46, 0.62, [26.64, 18.93]),
    'pallet-conveyor': view([27.5, 17.5], 150, 2.9, 4.7, 1.9, 0.46, 0.62),
  },
  9: {
    'quarantine': view([11, 11.5], 120, 2.9, 3.6, 1.9, 0.46, 0.36, [8.7, 13.43]),
    'qa-lab': view([11, 11.5], 120, 2.9, 3.6, 1.4, -0.46, 0.36),
  },
  10: {
    'racks': view([-18.5, 0], 90, 2.9, 5.9, 1.4, 0.46, 0.62, [-21.44, 1.7]),
    'docks': view([-60.5, 22], 225, 2.9, 5.9, 1.4, -0.46, 0.36, [-58.43, 22.36]),
  },
  11: {
    'yogurt-silo': view([-60.5, -36.5], 240, 2.9, 4.4, 1.4, 0.46, 0.1, [-60.5, -39.9]),
    'high-shear-mixer': view([-53, -44.5], 120, 2.9, 5.9, 1.4, -0.46, 0.62, [-54.13, -44.09]),
    'stabilizer-skid': view([-51.5, -43.5], 105, 2.9, 5.9, 1.4, 0.46, 0.62),
  },
  12: {
    'yogurt-homogenizer': view([-40.5, -45.5], 165, 2.9, 5.9, 1.4, -0.46, 0.62, [-38.33, -45.12]),
    'holding-cell': view([-40, -50.5], 210, 2.9, 3, 1.4, -0.46, 0.62, [-37.93, -50.86]),
    'reprocess-tank': view([-28.5, -51], 180, 2.9, 5.2, 1.4, 0.46, 0.62, [-27.45, -52.82]),
  },
  13: {
    'culture-pump': view([-29, -41], 135, 2.9, 5.9, 1.4, -0.46, 0.62, [-32.19, -42.16]),
    'ferment-tank-2': view([-22.5, -52], 285, 2.9, 5.9, 1.4, -0.46, 0.1, [-20.81, -52.62]),
  },
  14: {
    'smoothing-valve': view([-10, -45.5], 210, 2.9, 5.9, 1.4, 0.46, 0.62, [-12.07, -46.25]),
    'yogurt-cooler': view([-8, -45.5], 210, 2.9, 5.9, 1.4, 0.46, 0.62),
    'fruit-tank': view([-9, -50], 225, 2.9, 3.2, 1.4, 0.46, 0.36, [-10.82, -51.05]),
    'p8-buffer': view([-8.5, -45.5], 180, 2.9, 5.9, 1.4, -0.46, 0.36, [-6.94, -46.4]),
  },
  15: {
    'p8-filler': view([12, -41.5], 165, 2.9, 5.9, 1.4, 0.46, 0.62, [8.81, -42.66]),
    'p8-checkweigher': view([11, -49], 30, 2.9, 5.9, 1.4, 0.46, 0.62, [12.82, -47.95]),
  },
  16: {
    'yogurt-palletizer': view([27.5, -45], 90, 2.9, 3.1, 1.4, -0.46, 0.62, [27.5, -42.4]),
    'blast-chiller': view([38.5, -38], 180, 2.9, 5.9, 1.4, 0.46, 0.36, [36.68, -39.05]),
    'yogurt-pallets': view([38, -62], 30, 3.7, 5.2, 1.4, -0.46, 0.36, [36.2, -61.2]),
  },
  17: {
    'scm-milk-silo': view([-15, 34.5], 210, 2.9, 4.9, 1.4, -0.46, 0.36, [-14.41, 31.15]),
    'scm-sugar-silo': view([-3.5, 24.5], 60, 2.9, 5.9, 1.4, 0.46, 0.1, [-3.5, 26.6]),
  },
  18: {
    'scm-forewarmer': view([1, 35.5], 150, 2.9, 3, 1.4, 0.46, 0.62, [-1.25, 36.8]),
    'scm-evaporator': view([-6.5, 23], 285, 2.9, 5.9, 1.4, -0.46, 0.1, [-5.78, 24.97]),
  },
  19: {
    'scm-flash-cooler': view([0.5, 36], 225, 2.9, 2.9, 1.4, -0.46, 0.1, [3.44, 37.7]),
    'scm-seed-doser': view([1, 35.5], 210, 2.9, 3, 1.4, -0.46, 0.62),
  },
  20: {
    'scm-tank-4': view([8, 36.5], 180, 2.9, 2.9, 1.4, -0.46, 0.1, [11, 36.5]),
  },
  21: {
    'scm-can-sterilizer': view([17, 28.5], 120, 3.7, 4.2, 1.4, -0.46, 0.62, [14, 28.5]),
    'scm-filler': view([17, 28.5], 90, 2.9, 5.9, 1.4, 0.46, 0.62),
    'scm-seamer': view([19, 29], 90, 2.9, 5.3, 1.4, 0.46, 0.62),
    'scm-seam-bench': view([15, 34.5], 150, 2.9, 4.1, 1.4, -0.46, 0.62, [15, 32.4]),
  },
  22: {
    'scm-tray-packer': view([23.5, 33], 165, 2.9, 5.1, 1.4, -0.46, 0.62, [25.7, 33]),
    'scm-palletizer': view([25.5, 34.5], 165, 2.9, 3.7, 1.4, -0.46, 0.1),
    'scm-can-rack': view([30.5, 20], 45, 2.9, 5.9, 1.4, 0.46, 0.36, [30.76, 21.48]),
    'scm-dock': view([36, 33.5], 150, 2.9, 5.9, 1.4, 0.46, 0.1, [34.18, 34.55]),
  },
};

// The close-ups of a guided tour (phase 37, D54): while the guide talks on, the camera shows a machine near to, or what comes
// out of it, and moves slowly past; then the picture is the guide's again, as in a film. One view for each machine that the
// guide's words (src/data/guide.json: `close`) are about. They were chosen by eye, from pictures;
// tests/scene/guide/closeUps.test.ts holds them to the plant: nothing stands or drives between the camera and the machine.
import type { StageId } from '../../contracts';

export interface CloseUpView {
  /** What the camera looks at, metres over the floor: it comes out in the middle of what the cards leave free. */
  lookM: readonly [xM: number, overFloorM: number, zM: number];
  /** Where the camera stands, seen from there: degrees clockwise from north, so 180 is south of it, looking north. */
  bearingDeg: number;
  distanceM: number;
  /** How far back it can go in a narrow window, with nothing in between. */
  roomM: number;
  /** The camera's height over the floor. */
  heightM: number;
  /** How far round it moves meanwhile, in degrees; below 0 the other way. */
  turnDeg: number;
  /** What it looks at in a window that is higher than it is wide, where the picture has no room for all that a wide one shows. */
  uprightM?: CloseUpView['lookM'];
}

/** A stage's close-ups by the machine's id. */
export type CloseUps = Readonly<Record<string, CloseUpView>>;

/** How far nearer the camera has come at the end of its way, as a share of the distance: half of it before the middle, half after. */
const NEARER = 0.12;
/** It moves for about so long, slower and slower towards the end; a line takes four to nine seconds. */
const MOVE_S = 9;

/** How far along its way the camera is, `s` seconds into a close-up: from −0.5 to 0.5. */
export const wayAt = (s: number): number => Math.tanh(Math.max(0, s) / MOVE_S) - 0.5;
/** Where on its way it stands: the angle, and its distance as a share of the view's own. */
export const turnAt = (way: number, { turnDeg }: CloseUpView): number => way * turnDeg;
export const nearAt = (way: number): number => 1 - way * NEARER;
/** What the camera looks at in a window of this shape. */
export const lookAt = ({ lookM, uprightM }: CloseUpView, aspect: number): CloseUpView['lookM'] => (aspect < 1 && uprightM) || lookM;

type LookM = CloseUpView['lookM'];
const view = (lookM: LookM, bearingDeg: number, distanceM: number, roomM: number, heightM: number, turnDeg = 14): CloseUpView => ({ lookM, bearingDeg, distanceM, roomM, heightM, turnDeg });

export const CLOSE_UPS: Readonly<Partial<Record<StageId, CloseUps>>> = {
  2: {
    'plate-heat-exchanger': view([-28.9, 1.2, -14], 160, 3.6, 5, 1.5),
  },
  3: {
    'homogenizer': view([-20.6, 0.8, -13.4], 215, 2.8, 4, 1.7),
  },
  4: {
    'holding-tube': view([-14.8, 1.5, -14], 200, 3.4, 5, 1.3),
  },
  5: {
    'flash-vessel': view([-9.5, 3.4, -14], 172, 6, 7, 1.3),
  },
  6: {
    'aseptic-tank': view([4, 3, -14], 150, 7, 8, 4),
  },
  7: {
    // Between the two fillers, with both in the picture; a phone held upright has room for one.
    'filler-b': { ...view([21, 1.2, -14], 90, 8, 9, 3, 8), uprightM: [21, 1.4, -10.3] },
    'pack-conveyors': view([25, 1, -17.7], 190, 2.2, 3.5, 1.45),
  },
  8: {
    'palletizer': view([28, 1.5, 13], 150, 6, 7, 3),
    'stretch-wrapper': view([21.2, 1.3, 14.3], 200, 4.5, 6, 1.9),
  },
  9: {
    'quarantine': view([-2, 0.8, 9], 160, 16, 18, 8),
  },
  11: {
    'powder-station': view([-52, 2, -49.8], 70, 5, 6.5, 2.2, 10),
  },
  12: {
    'holding-cell': view([-35, 0.9, -51.5], 140, 5, 5.4, 2.6),
  },
  13: {
    'ferment-tank-2': view([-20, 2.6, -48.4], 160, 8, 9, 1.6),
  },
  15: {
    'p8-filler': view([7.4, 1.1, -47], 80, 4, 4.4, 2.3),
  },
  18: {
    'scm-evaporator': view([1.2, 4.2, 32.6], 165, 8.5, 9, 1.3),
  },
  20: {
    'scm-tank-4': view([8.5, 3, 32.7], 140, 8, 9, 2),
  },
  21: {
    'scm-filler': view([15.8, 1.35, 30.9], 140, 2.3, 2.6, 1.75),
    'scm-seamer': view([18.4, 1.2, 31], 150, 2.3, 2.8, 1.7),
  },
};

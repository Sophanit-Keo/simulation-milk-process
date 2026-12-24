// The way a can goes in the 3D view (phase 32), from the depalletizer's table to the tray: along the empty cans' belt,
// through the sterilizer, round the corner to the filling line, opened out by the timing screw, round the Elmar filler,
// along the transfer chain, round the Angelus seamer, over the checkweigher, past the labeller and into the tray packer.
//
// A can's place on it is counted in cans, not metres: the can `u` cans past the start stands where the u-th can of a full
// line does. One count a can keeps the wheels, the screw and the belts in step, whatever each one's pitch.
import * as at from './layout';

const RAD_PER_DEG = Math.PI / 180;

export interface CanPose {
  xM: number;
  zM: number;
}

interface Segment {
  readonly cans: number;
  /** Where the can `k` cans past the segment's start stands. */
  place(k: number, out: CanPose): void;
}

const line = (from: readonly [number, number], to: readonly [number, number], pitchM: number): Segment => {
  const lengthM = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const cans = lengthM / pitchM;
  return {
    cans,
    place(k, out) {
      const t = k / cans;
      out.xM = from[0] + (to[0] - from[0]) * t;
      out.zM = from[1] + (to[1] - from[1]) * t;
    },
  };
};

/** Round a wheel or a corner: angles from +x toward +z, in degrees. */
const arc = (centre: readonly [number, number], radiusM: number, fromDeg: number, toDeg: number, cans: number): Segment => ({
  cans,
  place(k, out) {
    const rad = (fromDeg + ((toDeg - fromDeg) * k) / cans) * RAD_PER_DEG;
    out.xM = centre[0] + radiusM * Math.cos(rad);
    out.zM = centre[1] + radiusM * Math.sin(rad);
  },
});

/** The timing screw: its pitch grows evenly from the queue's to the filler's. */
const worm = (fromXM: number, toXM: number, zM: number, fromPitchM: number, toPitchM: number): Segment => {
  const cans = (2 * (toXM - fromXM)) / (fromPitchM + toPitchM);
  return {
    cans,
    place(k, out) {
      out.xM = fromXM + fromPitchM * k + ((toPitchM - fromPitchM) * k * k) / (2 * cans);
      out.zM = zM;
    },
  };
};

const corner = (90 * RAD_PER_DEG * at.CORNER_RADIUS_M) / at.QUEUE_PITCH_M;
const F = at.FILLER;
const S = at.SEAMER;
const fillerStarIn: readonly [number, number] = [F.xM - F.starDxM, F.zM + F.starDzM];
const fillerStarOut: readonly [number, number] = [F.xM + F.starDxM, F.zM + F.starDzM];
const seamerStarIn: readonly [number, number] = [S.xM - S.starDxM, S.zM + S.starDzM];
const seamerStarOut: readonly [number, number] = [S.xM + S.starDxM, S.zM + S.starDzM];
/** A star carries a can from the belt's side round to 45° in front of the big wheel, or back. */
const STAR_DEG = 135;
/** The big wheel carries it the long way round behind. */
export const WHEEL_DEG = 270;
const starCans = (pockets: number): number => (pockets * STAR_DEG) / 360;
const wheelCans = (pockets: number): number => (pockets * WHEEL_DEG) / 360;

const SEGMENTS = {
  emptyBelt: line([at.DEPALLETIZER.xM - at.DEPALLETIZER.lengthM / 2, at.EMPTY_Z_M], [at.CROSS_X_M + at.CORNER_RADIUS_M, at.EMPTY_Z_M], at.QUEUE_PITCH_M),
  backCorner: arc([at.CROSS_X_M + at.CORNER_RADIUS_M, at.EMPTY_Z_M + at.CORNER_RADIUS_M], at.CORNER_RADIUS_M, 270, 180, corner),
  crossBelt: line([at.CROSS_X_M, at.EMPTY_Z_M + at.CORNER_RADIUS_M], [at.CROSS_X_M, at.LINE_Z_M - at.CORNER_RADIUS_M], at.QUEUE_PITCH_M),
  frontCorner: arc([at.CROSS_X_M + at.CORNER_RADIUS_M, at.LINE_Z_M - at.CORNER_RADIUS_M], at.CORNER_RADIUS_M, 180, 90, corner),
  queue: line([at.CROSS_X_M + at.CORNER_RADIUS_M, at.LINE_Z_M], [at.WORM_FROM_X_M, at.LINE_Z_M], at.QUEUE_PITCH_M),
  worm: worm(at.WORM_FROM_X_M, fillerStarIn[0], at.LINE_Z_M, at.QUEUE_PITCH_M, F.pitchM),
  fillerIn: arc(fillerStarIn, F.starRadiusM, 90, 90 - STAR_DEG, starCans(F.starPockets)),
  filler: arc([F.xM, F.zM], F.radiusM, 135, 135 + WHEEL_DEG, wheelCans(F.pistons)),
  fillerOut: arc(fillerStarOut, F.starRadiusM, 225, 90, starCans(F.starPockets)),
  transfer: line([fillerStarOut[0], at.LINE_Z_M], [seamerStarIn[0], at.LINE_Z_M], S.chainPitchM),
  seamerIn: arc(seamerStarIn, S.starRadiusM, 90, 90 - STAR_DEG, starCans(S.starPockets)),
  seamer: arc([S.xM, S.zM], S.radiusM, 135, 135 + WHEEL_DEG, wheelCans(S.heads)),
  seamerOut: arc(seamerStarOut, S.starRadiusM, 225, 90, starCans(S.starPockets)),
  outBelt: line([seamerStarOut[0], at.LINE_Z_M], [at.BELT_END_X_M, at.LINE_Z_M], S.chainPitchM),
} as const satisfies Record<string, Segment>;

export type PathSegment = keyof typeof SEGMENTS;
const ORDER = Object.keys(SEGMENTS) as PathSegment[];

/** Where each segment starts, in cans from the depalletizer. */
export const STARTS: Readonly<Record<PathSegment, number>> = (() => {
  const starts = {} as Record<PathSegment, number>;
  let u = 0;
  for (const id of ORDER) {
    starts[id] = u;
    u += SEGMENTS[id].cans;
  }
  return starts;
})();
/** The cans on a full line. */
export const PATH_CANS = STARTS.outBelt + SEGMENTS.outBelt.cans;

/** Where on the way out a belt's x lies, in cans. */
const outBeltU = (xM: number): number => STARTS.outBelt + (xM - seamerStarOut[0]) / S.chainPitchM;
/** The checkweigher's scale, its pusher, and the labeller. */
export const CHECK_U = outBeltU(at.CHECKWEIGHER.xM);
export const REJECT_U = outBeltU(at.REJECT_X_M);
export const LABEL_U = outBeltU(at.LABELLER.xM);
/** The cans inside the sterilizer, which hides them. */
const emptyBeltU = (xM: number): number => (at.DEPALLETIZER.xM - at.DEPALLETIZER.lengthM / 2 - xM) / at.QUEUE_PITCH_M;
export const STERILIZER_U = {
  from: emptyBeltU(at.CAN_STERILIZER.xM + at.CAN_STERILIZER.lengthM / 2),
  to: emptyBeltU(at.CAN_STERILIZER.xM - at.CAN_STERILIZER.lengthM / 2),
} as const;

/** Where the can `u` cans past the start stands. */
export function canPlace(u: number, out: CanPose): CanPose {
  let id: PathSegment = 'emptyBelt';
  for (const candidate of ORDER) {
    if (STARTS[candidate] > u) break;
    id = candidate;
  }
  SEGMENTS[id].place(Math.min(Math.max(u - STARTS[id], 0), SEGMENTS[id].cans), out);
  return out;
}

/** How far a can has gone round a wheel, 0 where it comes on to WHEEL_DEG where it leaves. */
export const wheelDeg = (wheel: 'filler' | 'seamer', u: number): number => ((u - STARTS[wheel]) / SEGMENTS[wheel].cans) * WHEEL_DEG;

const smooth = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/**
 * The Elmar's pistons, by how far round their pocket has come (degrees from the infeed star): down through the first part
 * of the turn, which pushes the condensed milk out of the cylinder into the can under it, held down until the can has
 * left, then up again on the way back to the infeed, which draws the next fill from the bowl.
 */
export const PISTON_DEG = { fillFrom: 12, fillTo: 205, drawFrom: 278, drawTo: 352 } as const;
/** How far down a piston is, 0–1, and so how full the can under it. */
export function pistonDownFrac(deg: number): number {
  if (deg < PISTON_DEG.drawFrom) return smooth((deg - PISTON_DEG.fillFrom) / (PISTON_DEG.fillTo - PISTON_DEG.fillFrom));
  return 1 - smooth((deg - PISTON_DEG.drawFrom) / (PISTON_DEG.drawTo - PISTON_DEG.drawFrom));
}
export const pistonFills = (deg: number): boolean => deg > PISTON_DEG.fillFrom && deg < PISTON_DEG.fillTo;

/**
 * The Angelus's heads, by how far round: the lifter raises the can and its lid to the chuck; the first operation's roll
 * folds the cover's curl under the body's flange; the second's irons the five layers tight; the lifter sets the can down.
 */
export const SEAM_DEG = { liftFrom: 4, liftTo: 30, firstFrom: 40, firstTo: 125, secondFrom: 140, secondTo: 225, dropFrom: 238, dropTo: 262 } as const;
export const liftFrac = (deg: number): number => smooth((deg - SEAM_DEG.liftFrom) / (SEAM_DEG.liftTo - SEAM_DEG.liftFrom)) * (1 - smooth((deg - SEAM_DEG.dropFrom) / (SEAM_DEG.dropTo - SEAM_DEG.dropFrom)));
/** How far in a seaming roll is, 0–1, over its part of the turn. */
export function rollFrac(deg: number, operation: 'first' | 'second'): number {
  const from = operation === 'first' ? SEAM_DEG.firstFrom : SEAM_DEG.secondFrom;
  const to = operation === 'first' ? SEAM_DEG.firstTo : SEAM_DEG.secondTo;
  return smooth((deg - from) / 25) * (1 - smooth((deg - (to - 15)) / 15));
}
/** A can has its lid from the seamer's infeed star on. */
export const LID_U = STARTS.seamerIn + SEGMENTS.seamerIn.cans / 2;

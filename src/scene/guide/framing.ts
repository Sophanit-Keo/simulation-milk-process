// Where the camera stands and looks so that the guide fills their place in the picture (phase 35, D46): from how far off,
// from which side and how high, it finds the turn that puts a point just over the cap at one place in it; and the same for
// a machine that is shown near to (phase 37, D54). No three.js here.

/** The point by which a view places the guide in the picture: a hand's breadth over the cap (guideSkeleton.ts: CAP_TOP_M). */
export const OVER_CAP_M = 1.53;

/** A view of the guide: every number of it can glide to another view's. */
export interface Framing {
  /** From the guide to the camera, clockwise from north (−z) as every heading in the plant; π is a camera south of them. */
  bearingRad: number;
  distanceM: number;
  /** The camera's height over the floor. */
  heightM: number;
  /** Where the guide stands across the free part of the picture: −1 its left edge, 1 its right edge. */
  acrossFrac: number;
  /** How high the point just over the cap is in it: −1 its foot, 1 its top edge. */
  capFrac: number;
}

/** The camera's lens, and the part of the picture that no card covers, from −1 to 1 as the camera counts it. */
export interface Lens {
  tanHalfHeight: number;
  aspect: number;
  leftFrac: number;
  rightFrac: number;
  topFrac: number;
  bottomFrac: number;
}

export interface CameraPose {
  xM: number;
  yM: number;
  zM: number;
  /** Clockwise from north, and up. */
  yawRad: number;
  pitchRad: number;
}

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));

export function wrapRad(rad: number): number {
  return rad - 2 * Math.PI * Math.round(rad / (2 * Math.PI));
}

/** The lens beside the guide, up and down: wider than the overview's, so the figure fills as much of the picture, with more of the plant. */
const LENS_DEG = 46;
/** Across it shows at least this much, up to the widest lens: a phone held upright has the machine in the picture too. */
const LEAST_ACROSS_DEG = 32;
const WIDEST_DEG = 64;

/** The camera's field of view up and down, in degrees, in a window of this shape. */
export function fovFor(aspect: number): number {
  const acrossDeg = (360 / Math.PI) * Math.atan(Math.tan((LEAST_ACROSS_DEG * Math.PI) / 360) / Math.max(aspect, 0.1));
  return clamp(acrossDeg, LENS_DEG, WIDEST_DEG);
}

/** A picture narrower than this has the guide and the machine side by side only from further off. */
const FULL_ASPECT = 1.25;

/** How far off the camera stands in a picture this wide: `distanceM`, and up to `roomM` in a narrow one. */
export function distanceFor(distanceM: number, roomM: number, aspect: number): number {
  return Math.min(Math.max(distanceM, roomM), distanceM * clamp(FULL_ASPECT / Math.max(aspect, 0.1), 1, 2));
}

/** How high in the picture the guide stands: in an upright one no higher than this, or the plant is at its top and the rest is bare floor. */
const UPRIGHT_ASPECT = 0.8;
const UPRIGHT_CAP_FRAC = 0.22;

export function capFor(capFrac: number, aspect: number): number {
  return aspect < UPRIGHT_ASPECT ? Math.min(capFrac, UPRIGHT_CAP_FRAC) : capFrac;
}

/** Writes the camera's pose for a view of someone who stands at (xM, zM) into `out`. */
export function frameGuide(out: CameraPose, xM: number, zM: number, floorM: number, view: Framing, lens: Lens): CameraPose {
  return framePoint(out, xM, OVER_CAP_M, zM, floorM, view, lens);
}

/** The same for any point, `overFloorM` high: it comes out where the view has the point over the cap. */
export function framePoint(out: CameraPose, xM: number, overFloorM: number, zM: number, floorM: number, view: Framing, lens: Lens): CameraPose {
  out.xM = xM + Math.sin(view.bearingRad) * view.distanceM;
  out.yM = floorM + view.heightM;
  out.zM = zM - Math.cos(view.bearingRad) * view.distanceM;
  // The point's place in the picture, as a way from the camera: right, up and ahead.
  const acrossFrac = (lens.leftFrac + lens.rightFrac) / 2 + (view.acrossFrac * (lens.rightFrac - lens.leftFrac)) / 2;
  const highFrac = (lens.bottomFrac + lens.topFrac) / 2 + (view.capFrac * (lens.topFrac - lens.bottomFrac)) / 2;
  const right = acrossFrac * lens.tanHalfHeight * lens.aspect;
  const up = highFrac * lens.tanHalfHeight;
  // And the same way in the plant.
  const riseM = overFloorM - view.heightM;
  const wayM = Math.hypot(view.distanceM, riseM);
  const long = Math.hypot(right, up, 1);
  const tilt = Math.asin(clamp(((riseM / wayM) * long) / Math.hypot(up, 1), -1, 1));
  out.pitchRad = tilt - Math.atan2(up, 1);
  const ahead = Math.cos(out.pitchRad) - up * Math.sin(out.pitchRad);
  out.yawRad = wrapRad(view.bearingRad + Math.PI - Math.atan2(right, ahead));
  return out;
}

// How the inspector gets about (phase 33, D40): picks up speed, turns the way they go, slides along what stands in the way,
// and follows a route by themselves until a key says otherwise. Angles are clockwise from north (−z), as on the map.
import { routeLengthM } from './route';
import type { PointXZ, WalkGrid } from './walkGrid';

/** A brisk walk, and a jog: about 5.4 and 13.7 km/h (sim assumptions; an adult walks at 1.4 m/s and jogs at 2.5 to 4). */
export const WALK_MPS = 1.5;
export const RUN_MPS = 3.8;
/** Up to speed in a fifth of a second, and stopped in less. */
const SPEED_UP_MPS2 = 8;
const SLOW_DOWN_MPS2 = 12;
/** How fast they turn: nine tenths of the way round in a quarter of a second. */
const TURN_PER_S = 9;
/** On a route they run while it is far, and walk the last stretch. */
const RUN_OVER_M = 7;
/** A corner of the route counts as reached this close to it, its end closer. */
const CORNER_M = 0.35;
const END_M = 0.06;
/**
 * Pressed against something whose end is this near to one side, they slip round it: a tank's cells have a flat face a step
 * or two wide, which a round tank has not. A wider machine stops them, as it should.
 */
const SLIP_STEPS_M = [0.2, 0.4, 0.6, 0.8, 1.0];
const SLIP_AHEAD_M = 0.3;
const SLIP_SHARE = 0.7;
/** Slower than this over STUCK_S, something is in the way. */
const STUCK_MPS = 0.25;
const STUCK_S = 0.8;

export const TAU = 2 * Math.PI;
/** An angle brought to −π…π. */
export const wrapRad = (rad: number): number => rad - TAU * Math.round(rad / TAU);
/** The angle of a direction on the floor: 0 to the north (−z), a quarter turn to the east (+x). */
export const headingOf = (dxM: number, dzM: number): number => Math.atan2(dxM, -dzM);

/** How a step along the route ended: there, or held up by something. */
export type RouteEnd = 'arrived' | 'stuck';

export interface Walker {
  readonly at: Readonly<PointXZ>;
  readonly headingRad: number;
  /** How fast they really go, which a wall makes less than they want. */
  readonly speedMps: number;
  readonly walkedM: number;
  /** The rest of the route they follow by themselves, or null. */
  readonly route: readonly PointXZ[] | null;
  /** What is left of it, in metres; 0 without one. */
  leftM(): number;
  /** Puts them down somewhere, at rest. */
  place(xM: number, zM: number, headingRad: number): void;
  follow(route: readonly PointXZ[] | null): void;
  /**
   * One frame: toward (eastMps, southMps), the velocity the controls ask for, or along the route while there is one and
   * they ask for none. Standing, they turn to `faceRad` if it is given; with `strafe` they face it on the move too.
   */
  update(dtS: number, eastMps: number, southMps: number, faceRad: number | null, strafe?: boolean): RouteEnd | null;
}

export function createWalker(grid: WalkGrid): Walker {
  const at: PointXZ = { xM: 0, zM: 0 };
  let headingRad = 0;
  let eastNow = 0;
  let southNow = 0;
  let speedMps = 0;
  let walkedM = 0;
  let route: readonly PointXZ[] | null = null;
  let next = 0;
  let stuckS = 0;

  /** Which way along a shut front the free end is nearer: 1 to the right of (eastMps, southMps), −1 to its left, 0 for neither. */
  const freeSide = (east: number, south: number): number => {
    for (const stepM of SLIP_STEPS_M) {
      for (const side of [1, -1]) {
        const xM = at.xM - south * side * stepM;
        const zM = at.zM + east * side * stepM;
        if (!grid.fits(xM, zM)) continue;
        if (grid.fits(xM + east * SLIP_AHEAD_M, zM + south * SLIP_AHEAD_M)) return side;
      }
    }
    return 0;
  };

  const walker: Walker = {
    at,
    get headingRad() {
      return headingRad;
    },
    get speedMps() {
      return speedMps;
    },
    get walkedM() {
      return walkedM;
    },
    get route() {
      return route;
    },
    leftM: () => (route ? routeLengthM(at, route, next) : 0),
    place(xM, zM, toRad) {
      at.xM = xM;
      at.zM = zM;
      headingRad = wrapRad(toRad);
      eastNow = southNow = speedMps = walkedM = 0;
      walker.follow(null);
    },
    follow(newRoute) {
      route = newRoute && newRoute.length > 0 ? newRoute : null;
      next = 0;
      stuckS = 0;
    },
    update(dtS, eastMps, southMps, faceRad, strafe = false) {
      if (!(dtS > 0)) return null;
      let ended: RouteEnd | null = null;
      if (eastMps !== 0 || southMps !== 0) walker.follow(null);
      else if (route) {
        while (next < route.length - 1 && Math.hypot(route[next].xM - at.xM, route[next].zM - at.zM) < CORNER_M) next++;
        const dxM = route[next].xM - at.xM;
        const dzM = route[next].zM - at.zM;
        const nextM = Math.hypot(dxM, dzM);
        const leftM = walker.leftM();
        if (leftM < END_M) {
          walker.follow(null);
          ended = 'arrived';
        } else {
          // Slower into the end, and never so fast that a slow frame steps over it.
          const wantedMps = Math.min(leftM > RUN_OVER_M ? RUN_MPS : WALK_MPS, Math.max(0.5, 3 * leftM), leftM / dtS);
          eastMps = (dxM / nextM) * wantedMps;
          southMps = (dzM / nextM) * wantedMps;
        }
      }

      const wantedMps = Math.hypot(eastMps, southMps);
      const changeMps = Math.hypot(eastMps - eastNow, southMps - southNow);
      const mostMps = (wantedMps > Math.hypot(eastNow, southNow) ? SPEED_UP_MPS2 : SLOW_DOWN_MPS2) * dtS;
      const share = changeMps > mostMps ? mostMps / changeMps : 1;
      eastNow += (eastMps - eastNow) * share;
      southNow += (southMps - southNow) * share;

      const fromXM = at.xM;
      const fromZM = at.zM;
      grid.move(at, eastNow * dtS, southNow * dtS);
      if (wantedMps > 0) {
        // Held up in front though not at the sides: slip toward the nearer end.
        const east = eastMps / wantedMps;
        const south = southMps / wantedMps;
        const aheadM = (at.xM - fromXM) * east + (at.zM - fromZM) * south;
        const askedM = Math.min(wantedMps, Math.hypot(eastNow, southNow) + mostMps) * dtS;
        if (aheadM < 0.3 * askedM && Math.hypot(at.xM - fromXM, at.zM - fromZM) < 0.5 * askedM) {
          const side = freeSide(east, south);
          const slipM = side * wantedMps * SLIP_SHARE * dtS;
          if (side !== 0) grid.move(at, -south * slipM, east * slipM);
        }
      }
      const movedM = Math.hypot(at.xM - fromXM, at.zM - fromZM);
      walkedM += movedM;
      // What a wall takes off their speed is gone: they do not wind up against it.
      speedMps = movedM / dtS;
      const gotMps = Math.hypot(eastNow, southNow);
      if (gotMps > 0) {
        // Only what they still make along the way they meant to go: a push or a slip to the side is no speed of theirs.
        const kept = Math.min(1, Math.max(0, ((at.xM - fromXM) * eastNow + (at.zM - fromZM) * southNow) / (gotMps * gotMps * dtS)));
        eastNow *= kept;
        southNow *= kept;
      }

      if (route) {
        stuckS = speedMps < STUCK_MPS && walker.leftM() > 2 * END_M ? stuckS + dtS : 0;
        if (stuckS > STUCK_S) {
          walker.follow(null);
          ended = 'stuck';
        }
      }

      const goesRad = wantedMps > 0.05 ? headingOf(eastMps, southMps) : null;
      const towardRad = strafe ? (faceRad ?? goesRad) : (goesRad ?? faceRad);
      if (towardRad !== null) headingRad = wrapRad(headingRad + wrapRad(towardRad - headingRad) * (1 - Math.exp(-TURN_PER_S * dtS)));
      return ended;
    },
  };
  return walker;
}

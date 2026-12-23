// The can store's stacker crane (phase 32): it runs along the aisle between the two rack rows on its rails, lifts its
// carriage up its mast, and reaches a pallet out to either side on its forks. It fetches a finished pallet from the
// palletizer's rollers into the rack, and a released one from the rack to the dock's rollers.
//
// A job is a list of steps, each a length of animation time and what moves over it, so a step is easy to follow and to
// test. The crane keeps at most two jobs: when the sim makes and ships pallets faster than it can carry them, at a high
// speed, the ones between go into the rack and onto the truck without it.
import type { PointM } from '../../layout';
import * as at from './layout';
import { smooth } from './look';

/** Along the aisle, and up the mast, on animation time. */
const TRAVEL_M_PER_S = 2.2;
const LIFT_M_PER_S = 0.9;
/** One reach of the forks out or back, and the short lift that takes a pallet's weight. */
const REACH_S = 0.75;
const TAKE_S = 0.3;
const TAKE_M = 0.07;
const MAX_JOBS = 2;

export interface CraneJob {
  /** 'store' takes a pallet to the rack, 'fetch' brings one out of it. */
  readonly kind: 'store' | 'fetch';
  readonly from: PointM;
  readonly to: PointM;
  /** Which batch's colour the pallet shows; the store's own meaning. */
  readonly tag: number;
}

interface Step {
  readonly s: number;
  run(t: number): void;
}

export interface Crane {
  /** The carriage: along the aisle, its forks' height, and how far they reach, to the west below 0. */
  readonly zM: number;
  readonly yM: number;
  readonly reachM: number;
  /** The job at hand, and whether its pallet is on the forks. */
  readonly job: CraneJob | null;
  readonly carrying: boolean;
  /** Jobs at hand and waiting, of a kind or of both. */
  jobs(kind?: CraneJob['kind']): number;
  /** Takes on a job; false when it has enough to do. */
  give(job: CraneJob): boolean;
  /** Moves on by `motionS`; `onDone` hears of each job whose pallet has been set down. */
  advance(motionS: number, onDone: (job: CraneJob) => void): void;
}

export function createCrane(): Crane {
  let zM: number = at.STATION_Z_M;
  let yM: number = at.ROLLER_TOP_M;
  let reachM = 0;
  let carrying = false;
  let job: CraneJob | null = null;
  const queue: CraneJob[] = [];
  let steps: Step[] = [];
  let stepS = 0;

  /** The steps of one job from where the crane stands now. */
  function plan(next: CraneJob): Step[] {
    const out: Step[] = [];
    let atZM = zM;
    let atYM = yM;
    const travel = ([, toYM, toZM]: PointM): void => {
      const fromZM = atZM;
      const fromYM = atYM;
      out.push({
        s: 0.15 + Math.max(Math.abs(toZM - fromZM) / TRAVEL_M_PER_S, Math.abs(toYM - fromYM) / LIFT_M_PER_S) * 1.3,
        run(t) {
          zM = fromZM + (toZM - fromZM) * smooth(t);
          yM = fromYM + (toYM - fromYM) * smooth(t);
        },
      });
      atZM = toZM;
      atYM = toYM;
    };
    const reach = (fromM: number, toM: number): void => void out.push({ s: REACH_S, run: (t) => (reachM = fromM + (toM - fromM) * smooth(t)) });
    const lift = (byM: number, thenCarries: boolean): void => {
      const fromYM = atYM;
      out.push({
        s: TAKE_S,
        run(t) {
          yM = fromYM + byM * t;
          if (t >= 1) carrying = thenCarries;
        },
      });
      atYM += byM;
    };
    const pickM = next.from[0] - at.RACK.aisleXM;
    const placeM = next.to[0] - at.RACK.aisleXM;
    travel(next.from);
    reach(0, pickM);
    lift(TAKE_M, true);
    reach(pickM, 0);
    travel([next.to[0], next.to[1] + TAKE_M, next.to[2]]);
    reach(0, placeM);
    lift(-TAKE_M, false);
    reach(placeM, 0);
    return out;
  }

  return {
    get zM() {
      return zM;
    },
    get yM() {
      return yM;
    },
    get reachM() {
      return reachM;
    },
    get job() {
      return job;
    },
    get carrying() {
      return carrying;
    },
    jobs: (kind) => [job, ...queue].filter((each) => each !== null && (kind === undefined || each.kind === kind)).length,
    give(next) {
      if ((job ? 1 : 0) + queue.length >= MAX_JOBS) return false;
      queue.push(next);
      return true;
    },
    advance(motionS, onDone) {
      let leftS = motionS;
      while (leftS > 0) {
        if (!job) {
          job = queue.shift() ?? null;
          if (!job) return;
          steps = plan(job);
          stepS = 0;
        }
        const step = steps[0];
        if (!step) {
          job = null;
          continue;
        }
        const takenS = Math.min(leftS, step.s - stepS);
        stepS += takenS;
        leftS -= takenS;
        const wasCarrying = carrying;
        step.run(Math.min(1, stepS / step.s));
        if (stepS >= step.s) {
          steps.shift();
          stepS = 0;
        }
        if (wasCarrying && !carrying) onDone(job);
      }
    },
  };
}

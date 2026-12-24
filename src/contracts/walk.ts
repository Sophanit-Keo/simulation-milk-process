import type { StageId, ZoneId } from './stages';

/**
 * The QA inspector's walk (phase 33, D39–D41): what `ui` and `scene` share while the viewer walks through the plant.
 * The walk only looks: like the view events it never reaches the sim, so it is no part of the Snapshot or its version.
 *
 * What changes every frame passes through two plain objects made once (createWalkLink), so a frame allocates nothing:
 * `ui` writes the keys, the drags and the stick into WalkInput, `scene` writes where the inspector is into WalkState.
 * What happens once in a while (a goal, an inspection, an arrival) goes over the view bus (view.ts).
 */

/** Where the camera stands during the walk: behind the inspector, or at their eyes. */
export type WalkCamera = 'follow' | 'first';
export const WALK_CAMERAS: readonly WalkCamera[] = ['follow', 'first'];

/** What the inspector takes in the hand for a check on a product: a milk sample, a UHT pack, a yogurt cup or a can. */
export type WalkSample = 'bottle' | 'pack' | 'cup' | 'can';
export const WALK_SAMPLES: readonly WalkSample[] = ['bottle', 'pack', 'cup', 'can'];

/** The controls now, as `ui` reads them from keys, pointer and touch. */
export interface WalkInput {
  /** Steps to the right (−1 is left) and forward (−1 is back), as the camera looks: a key gives ±1, a stick anything between. */
  rightFrac: number;
  forwardFrac: number;
  /** Turns the view right (−1 is left) while a key is held. */
  turnFrac: number;
  run: boolean;
  /**
   * How far the view was dragged since `scene` last looked, right and up, in radians; `scene` takes it and sets it back
   * to 0, so a drag between two frames is never lost or counted twice.
   */
  lookYawRad: number;
  lookPitchRad: number;
  /** Turns of the wheel since `scene` last looked, +1 a notch away; set back to 0 as the drag is. */
  zoomSteps: number;
}

/** A machine the inspector can walk up to: a mark on the map, and the name on its card. */
export interface WalkMachine {
  readonly id: string;
  readonly label: string;
  readonly stage: StageId;
  readonly xM: number;
  readonly zM: number;
}

/** A hall's floor, for the map. */
export interface WalkHall {
  readonly zone: ZoneId;
  readonly xMinM: number;
  readonly xMaxM: number;
  readonly zMinM: number;
  readonly zMaxM: number;
}

/** The inspector and the camera now, as `scene` moves them. */
export interface WalkState {
  /** True once the inspector stands in the plant, until the walk ends. */
  on: boolean;
  /** Where they stand, in plant metres. */
  xM: number;
  zM: number;
  /** The way they face and the way the camera looks, in radians clockwise from north (−z) as the map shows them. */
  headingRad: number;
  viewRad: number;
  speedMps: number;
  /** Metres walked since this walk began. */
  walkedM: number;
  camera: WalkCamera;
  /** The hall they stand in, or null in a walkway between halls. */
  zone: ZoneId | null;
  /** The machine in reach that they face, or null. */
  machineId: string | null;
  /** They walk by themselves, to a goal or to a point clicked. */
  auto: boolean;
  /** They were on their way by themselves and gave up: no way there, or something stands in it. Until they walk again. */
  heldUp: boolean;
  /**
   * The goal: a machine, how far it is along the way (straight through while something shuts that), and where it lies from
   * the way the camera looks (radians, right positive).
   */
  goalId: string | null;
  goalM: number;
  goalBearingRad: number;
  /** The halls and the machines, set once, before `on` is first true. */
  halls: readonly WalkHall[];
  machines: readonly WalkMachine[];
}

export interface WalkLink {
  readonly input: WalkInput;
  readonly state: WalkState;
}

export function createWalkLink(): WalkLink {
  return {
    input: { rightFrac: 0, forwardFrac: 0, turnFrac: 0, run: false, lookYawRad: 0, lookPitchRad: 0, zoomSteps: 0 },
    state: {
      on: false,
      xM: 0,
      zM: 0,
      headingRad: 0,
      viewRad: 0,
      speedMps: 0,
      walkedM: 0,
      camera: 'follow',
      zone: null,
      machineId: null,
      auto: false,
      heldUp: false,
      goalId: null,
      goalM: 0,
      goalBearingRad: 0,
      halls: [],
      machines: [],
    },
  };
}

/** Lets go of every key, the stick and the drag: when the walk ends, or its window loses the keyboard. */
export function releaseWalkInput(input: WalkInput): void {
  input.rightFrac = 0;
  input.forwardFrac = 0;
  input.turnFrac = 0;
  input.run = false;
  input.lookYawRad = 0;
  input.lookPitchRad = 0;
  input.zoomSteps = 0;
}

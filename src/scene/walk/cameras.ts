// The viewer's eyes during the QA walk (phase 33, D40): behind the inspector's shoulder, or where their own eyes are. The
// view's direction belongs to the viewer: a drag, a key or the stick turns it, and the inspector walks by it.
import * as THREE from 'three';
import type { WalkCamera } from '../../contracts';
import type { PointXZ, WalkGrid } from './walkGrid';
import { wrapRad } from './walker';

/** Vertical fields of view. A window taller than it is wide opens them until SIDE_FOV shows from side to side. */
const FOV_DEG: Readonly<Record<WalkCamera, number>> = { follow: 56, first: 66 };
const SIDE_FOV_DEG = 44;
const MAX_FOV_DEG = 84;

/** What the follow camera looks at: past the right shoulder, further to the side while a card shows beside it. */
const LOOK_AT_M = 1.5;
const SHOULDER_M = 0.36;
const INSPECT_SHOULDER_M = 0.62;
/** How far behind it stands: the wheel moves it between the two ends, a card brings it nearer. */
export const FOLLOW_M = 3.4;
const NEAREST_M = 1.6;
const FURTHEST_M = 7;
const INSPECT_M = 2.6;
const ZOOM_STEP = 1.13;
/** A wall or a machine between them pulls the camera in at once, this far off it; it goes back out at its ease. */
const OFF_WALL_M = 0.2;
const CLOSEST_M = 0.35;
const EASE_OUT_PER_S = 3.5;
/** Nearer than this the inspector would fill the view, so they do not show. */
const HIDE_WITHIN_M = 0.75;
/**
 * Beside a machine the view comes round behind them; with less room there than this it goes to a side instead, by the
 * first of these angles that has it, or by the one with the most. It looks again this often: a forklift may have left.
 */
const ROOM_BEHIND_M = 1.7;
const ASIDE_RAD = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.55, -1.55] as const;
const LOOK_ASIDE_EVERY_S = 0.5;

/** Looking down (−) and up (+): the follow camera must not dig into the floor, the eyes may look at the shoes. */
const START_PITCH_RAD = -0.2;
const PITCH_LIMITS: Readonly<Record<WalkCamera, readonly [down: number, up: number]>> = { follow: [-1.15, 0.3], first: [-1.2, 1.2] };
/** The follow camera's own delay behind the inspector, which takes the jolt out of a start and a stop. */
const LAG_PER_S = 14;
/** The eyes' ups and downs with prefers-reduced-motion: all but none. */
const STILL_EYES_PER_S = 1.5;
/** After the viewer has turned the view it stays that way this long before it swings back behind the inspector. */
const HOLD_S = 1.4;

/** The flight in from the orbit camera, and the change between the two cameras. */
const FLY_IN_S = 1.5;
const CHANGE_S = 0.35;

/** What the eyes follow, this frame. */
export interface WalkSubject {
  at: Readonly<PointXZ>;
  headingRad: number;
  /** Where the inspector's own eyes are. */
  eyeM: Readonly<THREE.Vector3>;
  /** How fast the view swings round to their heading while the viewer lets it be: 1/s, 0 for not at all. */
  swingPerS: number;
  inspecting: boolean;
}

export interface WalkEyes {
  /** The way the view looks: clockwise from north, and up. */
  readonly viewRad: number;
  readonly pitchRad: number;
  readonly camera: WalkCamera;
  /** Whether the inspector would only be in the way of the view: the camera is pushed up against them. */
  readonly tooClose: boolean;
  /** Takes the camera over from wherever it is; `jump` without the flight. */
  begin(viewRad: number, jump: boolean): void;
  show(camera: WalkCamera, jump: boolean): void;
  /** The viewer turns the view right and up, and moves the follow camera out (+) or in. */
  turn(rightRad: number, upRad: number, zoomSteps: number): void;
  update(dtS: number, subject: WalkSubject, still: boolean): void;
}

export function createWalkEyes(view: THREE.PerspectiveCamera, grid: WalkGrid): WalkEyes {
  let viewRad = 0;
  let pitchRad = START_PITCH_RAD;
  let camera: WalkCamera = 'follow';
  let distanceM = FOLLOW_M;
  let outM = FOLLOW_M;
  let shoulderM = SHOULDER_M;
  let holdS = 0;
  let asideRad = 0;
  let sinceAsideS = Infinity;

  const from = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), fovDeg: 40 };
  let blendS = 0;
  let blendForS = 0;
  /** What the follow camera follows, a little behind the inspector; null until its first frame. */
  let followed: PointXZ | null = null;
  let eyeYM = 0;

  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const ease = (perS: number, dtS: number): number => 1 - Math.exp(-perS * dtS);

  const blendFrom = (forS: number): void => {
    from.position.copy(view.position);
    from.quaternion.copy(view.quaternion);
    from.fovDeg = view.fov;
    blendS = 0;
    blendForS = forS;
  };
  const limitPitch = (): void => {
    const [down, up] = PITCH_LIMITS[camera];
    pitchRad = Math.min(up, Math.max(down, pitchRad));
  };

  /** The point past the shoulder that the follow camera looks at, and the way back from it to the camera. */
  let aimXM = 0;
  let aimZM = 0;
  const back = new THREE.Vector3();
  /** Sets both for a view along `yawRad`, and says how far back the camera can stand: `wantedM`, or up to what is in its way. */
  const roomM = (at: Readonly<PointXZ>, yawRad: number, wantedM: number): number => {
    const rightX = Math.cos(yawRad);
    const rightZ = Math.sin(yawRad);
    // Past the shoulder, unless a wall is there.
    const asideM = shoulderM * grid.clearSight(at.xM, LOOK_AT_M, at.zM, at.xM + rightX * (shoulderM + 0.1), LOOK_AT_M, at.zM + rightZ * (shoulderM + 0.1));
    aimXM = at.xM + rightX * asideM;
    aimZM = at.zM + rightZ * asideM;
    const level = Math.cos(pitchRad);
    back.set(-rightZ * level, -Math.sin(pitchRad), rightX * level);
    const sightM = wantedM + OFF_WALL_M;
    return Math.max(CLOSEST_M, sightM * grid.clearSight(aimXM, LOOK_AT_M, aimZM, aimXM + back.x * sightM, LOOK_AT_M + back.y * sightM, aimZM + back.z * sightM) - OFF_WALL_M);
  };
  /** Which side to look from while they inspect a machine: behind them if there is room. */
  const findAside = ({ at, headingRad }: WalkSubject): void => {
    sinceAsideS = 0;
    if (roomM(at, headingRad + asideRad, INSPECT_M) >= ROOM_BEHIND_M) return;
    let mostM = 0;
    for (const rad of ASIDE_RAD) {
      const freeM = roomM(at, headingRad + rad, INSPECT_M);
      if (freeM < mostM + 0.2) continue;
      mostM = freeM;
      asideRad = rad;
      if (freeM >= ROOM_BEHIND_M) return;
    }
  };

  const follow = (dtS: number, { at, inspecting }: WalkSubject): void => {
    if (!followed || Math.hypot(at.xM - followed.xM, at.zM - followed.zM) > 3) followed = { xM: at.xM, zM: at.zM };
    followed.xM += (at.xM - followed.xM) * ease(LAG_PER_S, dtS);
    followed.zM += (at.zM - followed.zM) * ease(LAG_PER_S, dtS);
    shoulderM += ((inspecting ? INSPECT_SHOULDER_M : SHOULDER_M) - shoulderM) * ease(5, dtS);
    const freeM = roomM(followed, viewRad, inspecting ? Math.min(distanceM, INSPECT_M) : distanceM);
    outM = freeM < outM ? freeM : outM + (freeM - outM) * ease(EASE_OUT_PER_S, dtS);
    position.set(aimXM + back.x * outM, LOOK_AT_M + back.y * outM, aimZM + back.z * outM);
  };

  const fovFor = (kind: WalkCamera): number => {
    const sideDeg = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(SIDE_FOV_DEG) / 2) / view.aspect));
    return Math.min(MAX_FOV_DEG, Math.max(FOV_DEG[kind], sideDeg));
  };

  return {
    get viewRad() {
      return viewRad;
    },
    get pitchRad() {
      return pitchRad;
    },
    get camera() {
      return camera;
    },
    get tooClose() {
      return camera === 'follow' && outM < HIDE_WITHIN_M;
    },
    begin(toRad, jump) {
      viewRad = wrapRad(toRad);
      pitchRad = START_PITCH_RAD;
      outM = distanceM;
      shoulderM = SHOULDER_M;
      holdS = 0;
      followed = null;
      eyeYM = 0;
      blendFrom(jump ? 0 : FLY_IN_S);
    },
    show(kind, jump) {
      if (kind === camera) return;
      camera = kind;
      limitPitch();
      // Back behind the inspector the view starts level enough to see over their shoulder.
      if (kind === 'follow') pitchRad = Math.min(pitchRad, START_PITCH_RAD / 2);
      outM = CLOSEST_M;
      blendFrom(jump ? 0 : CHANGE_S);
    },
    turn(rightRad, upRad, zoomSteps) {
      if (rightRad !== 0 || upRad !== 0) {
        viewRad = wrapRad(viewRad + rightRad);
        pitchRad += upRad;
        limitPitch();
        holdS = HOLD_S;
      }
      if (zoomSteps !== 0) distanceM = Math.min(FURTHEST_M, Math.max(NEAREST_M, distanceM * ZOOM_STEP ** zoomSteps));
    },
    update(dtS, subject, still) {
      holdS = Math.max(0, holdS - dtS);
      sinceAsideS += dtS;
      if (camera !== 'follow' || !subject.inspecting) {
        asideRad = 0;
        sinceAsideS = Infinity;
      } else if (sinceAsideS >= LOOK_ASIDE_EVERY_S) findAside(subject);
      if (holdS === 0 && subject.swingPerS > 0) viewRad = wrapRad(viewRad + wrapRad(subject.headingRad + asideRad - viewRad) * ease(subject.swingPerS, dtS));

      if (camera === 'follow') follow(dtS, subject);
      else {
        followed = null;
        eyeYM = eyeYM === 0 ? subject.eyeM.y : eyeYM + (subject.eyeM.y - eyeYM) * (still ? ease(STILL_EYES_PER_S, dtS) : 1);
        position.set(subject.eyeM.x, eyeYM, subject.eyeM.z);
      }
      quaternion.setFromEuler(euler.set(pitchRad, -viewRad, 0, 'YXZ'));
      let fovDeg = fovFor(camera);

      if (blendS < blendForS) {
        blendS += dtS;
        const k = Math.min(1, blendS / blendForS);
        const eased = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
        position.lerpVectors(from.position, position, eased);
        quaternion.slerpQuaternions(from.quaternion, quaternion, eased);
        fovDeg = from.fovDeg + (fovDeg - from.fovDeg) * eased;
      }
      view.position.copy(position);
      view.quaternion.copy(quaternion);
      if (view.fov !== fovDeg) {
        view.fov = fovDeg;
        view.updateProjectionMatrix();
      }
    },
  };
}

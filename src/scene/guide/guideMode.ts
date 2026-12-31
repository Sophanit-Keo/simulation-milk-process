// The guided tour in the 3D view (phase 35, D46). At each stop the camera first flies to the stage's wide view, as on every
// tour (cameraFlight.ts); then it comes down to Dara, who walks in and turns to the viewer. From then on the screen's side
// speaks (src/ui/guide); here he moves his mouth and his hands, walks from machine to machine as he talks and shows each,
// and the camera goes with him; where the next machine is too far, the picture cuts to it, as in a film. As the tour goes on
// he walks off, and comes in again at the next stage. This module loads when a guided tour first starts.
import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { GuideLink, StageId } from '../../contracts';
import type { Equipment } from '../equipment';
import type { LabelsNear } from '../equipmentLabels';
import { FLOOR_TOP_M } from '../walk/inspector';
import { createBoy, type BoyInput } from './boy';
import { CAP_TOP_M } from './boySkeleton';
import { distanceFor, frameHim, wrapRad, type CameraPose, type Framing, type Lens } from './framing';
import { SHOTS, walksTo, type Shot, type ShotView } from './shots';

/** The stage's wide view stands this long before the camera comes down to him. */
const WIDE_S = 0.55;
/** The camera's lens beside him, wider than the overview's: he fills the same part of the picture with more of the plant. */
const FOV_DEG = 46;
/** The way down to him, and the way round him from one machine to the next, if his own takes no longer. */
const DOWN_S = 1.9;
const SWING_S = 1.7;
/** A boy's quick walk; he slows down over the last of the way, and turns to the viewer in about half a second. */
const WALK_MPS = 1.35;
const SLOW_M = 0.55;
const TURN_PER_S = 7;
/** This near to facing the viewer he may speak. */
const FACING_RAD = 0.6;
/** He walks off as the camera leaves, and after this long he is gone. */
const LEAVE_S = 2.2;
/** He shows a machine for so long, half turned to it, and first looks at it himself; then he talks on, still a little to it. */
const SHOW_S = 2.6;
const GLANCE_S = 1.1;
const SHOW_TURN_RAD = 0.42;
const TALK_TURN_RAD = 0.16;
/** To say hello and goodbye he stands nearer, and more in the middle. */
const MEET = { distanceM: 2.75, heightM: 1.42, acrossFrac: 0.16, capFrac: 0.5 } as const;
/** The camera is never quite still: it drifts this far to either side. */
const SWAY_RAD = 0.022;
const SWAY_PER_S = 0.33;
/** Where the orbit controls look: what they turn round once the viewer takes the camera. */
const AHEAD_M = 3.4;
/** The label of the machine he shows is at most this large, and keeps this far from the picture's edges and what covers it. */
const LABEL_PX = { width: 260, height: 22, gap: 8 } as const;
/** It gives way to a corner that is taken, and to his head, over this many pixels on the way to them: it never jumps. */
const GIVE_WAY_PX = 40;
/** Half his head's width, and how far over his cap the label's foot is, in parts of the picture's height. */
const HEAD_HALF_FRAC = 0.075;
const OVER_CAP_FRAC = 0.1;
/** Further from him than this the camera sees the plant and not him: every machine has its label again. */
const NEAR_HIM_M = 14;

type Phase = 'away' | 'coming' | 'there' | 'leaving';

export interface GuideModeOptions {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  equipment: readonly Equipment[];
  link: GuideLink;
  /** The tour is over while the camera stands beside him, and nothing else moves it. */
  onLeft(stage: StageId): void;
}

export interface GuideDebug {
  phase: Phase;
  stage: StageId | null;
  xM: number;
  zM: number;
  /** Whether the camera is his now, and not the viewer's or on its way. */
  camera: boolean;
  machineId: string | null;
}

export interface GuideMode {
  begin(): void;
  /** Takes effect with the next update: a tour that begins again before that goes on as if nothing had been. */
  end(): void;
  /** The viewer has taken the camera: it is theirs until the next stop, or until they give it back (GuideCue.follow). */
  letGo(): void;
  /** Every frame, after the flight's; `flying` while the camera is on its way to a wide view. True while the camera is his. */
  update(dtS: number, flying: boolean): boolean;
  /** Where he stands while the camera is near him, for the shadows and the labels; else null. */
  readonly near: LabelsNear | null;
  debugState(): GuideDebug;
  dispose(): void;
}

const ease = (k: number): number => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

export function createGuideMode({ scene, camera, controls, equipment, link, onLeft }: GuideModeOptions): GuideMode {
  const { cue, state } = link;
  const canvas = controls.domElement as HTMLElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const boy = createBoy();
  boy.object.visible = false;
  scene.add(boy.object);
  const machinesM = new Map(equipment.map(({ id, labelAnchorM: [xM, yM, zM] }) => [id, new THREE.Vector3(xM, yM * 0.62, zM)]));

  let on = false;
  let clockS = 0;
  let phase: Phase = 'away';
  let phaseS = 0;
  /** The stop he is at or on his way to (GuideCue.stop), and its shot. */
  let stop = 0;
  let stage: StageId | null = null;
  let shot: Shot | null = null;
  /** Since when the camera has stood in the stage's wide view, before he comes. */
  let wideS = 0;
  /** Where he came from last: that way he walks off. */
  let offM: readonly [xM: number, zM: number] = [0, 0];
  let hasCamera = false;
  /** How often the viewer had given the camera back to him, when he last looked. */
  let follow = 0;
  /** He is walking into a picture that already waits for him, and the camera does not go with him. */
  let walksIn = false;
  /** The machine he stands at or is on his way to; until he has named one, the stop's first. */
  let machineId: string | null = null;
  let place: ShotView | null = null;
  /** He says hello or goodbye: the camera is nearer. */
  let meeting = false;
  /** Since when he has shown the machine, from when he stood there. */
  let shownS = 0;
  const input: BoyInput = { xM: 0, zM: 0, headingRad: 0, speedMps: 0, gesture: 'rest', showM: null, lookM: null, mouth: 0 };
  const near = { xM: 0, zM: 0, machineId: null as string | null, withinM: 0, labelM: null as THREE.Vector3 | null, labelCentre: new THREE.Vector2(0.5, 1) };
  const labelAnchorsM = new Map(equipment.map(({ id, labelAnchorM }) => [id, new THREE.Vector3(...labelAnchorM)]));
  const labelM = new THREE.Vector3();
  const headM = new THREE.Vector3();

  const enter = (next: Phase): void => {
    phase = next;
    phaseS = 0;
  };

  // The camera: it glides from the view it had (`from`) to the one it should have (`to`). On the way down to him it comes
  // from wherever the flight has left it instead (`startM`, `startTurn`).
  const view: Framing = { bearingRad: 0, distanceM: 1, heightM: 1, acrossFrac: 0, capFrac: 0 };
  const from: Framing = { ...view };
  const to: Framing = { ...view };
  let glideS = 0;
  let glideLongS = SWING_S;
  let descending = false;
  let startFovDeg = FOV_DEG;
  const startM = new THREE.Vector3();
  const startTurn = new THREE.Quaternion();
  const lens: Lens = { tanHalfHeight: 1, aspect: 1, leftFrac: -1, rightFrac: 1, topFrac: 1, bottomFrac: -1 };
  const pose: CameraPose = { xM: 0, yM: 0, zM: 0, yawRad: 0, pitchRad: 0 };
  const poseM = new THREE.Vector3();
  const poseTurn = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const ahead = new THREE.Vector3();

  const aim = (out: Framing, { bearingDeg, distanceM, roomM, heightM, acrossFrac, capFrac }: ShotView): void => {
    out.bearingRad = THREE.MathUtils.degToRad(bearingDeg);
    out.distanceM = distanceFor(meeting ? MEET.distanceM : distanceM, roomM, camera.aspect);
    out.heightM = meeting ? MEET.heightM : heightM;
    out.acrossFrac = meeting ? Math.sign(acrossFrac) * MEET.acrossFrac : acrossFrac;
    out.capFrac = meeting ? MEET.capFrac : capFrac;
  };
  const readLens = (): void => {
    const widthPx = canvas.clientWidth || 1;
    const heightPx = canvas.clientHeight || 1;
    const { top, right, bottom, left } = cue.coveredPx;
    lens.tanHalfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);
    lens.aspect = camera.aspect;
    lens.leftFrac = -1 + (2 * left) / widthPx;
    lens.rightFrac = 1 - (2 * right) / widthPx;
    lens.topFrac = 1 - (2 * top) / heightPx;
    lens.bottomFrac = -1 + (2 * bottom) / heightPx;
  };
  /** Sets off to another view, from where the camera is now; `longS` is how long he walks meanwhile. */
  const glide = (longS: number): void => {
    if (descending) {
      startM.copy(camera.position);
      startTurn.copy(camera.quaternion);
      startFovDeg = camera.fov;
    } else Object.assign(from, view);
    glideS = 0;
    glideLongS = Math.max(SWING_S, longS);
  };
  /** Cuts to another view at once. */
  const cut = (wanted: ShotView): void => {
    descending = false;
    aim(from, wanted);
    glideS = SWING_S;
    glideLongS = SWING_S;
  };
  /** Frames him where he is; as he walks into a picture, where he will stand. */
  const moveCamera = (wanted: ShotView, dtS: number): void => {
    const still = reducedMotion.matches;
    glideS += dtS;
    const k = still ? 1 : ease(Math.min(1, glideS / (descending ? DOWN_S : glideLongS)));
    if (k >= 1) descending = false;
    const fovDeg = descending ? lerp(startFovDeg, FOV_DEG, k) : FOV_DEG;
    if (camera.fov !== fovDeg) {
      camera.fov = fovDeg;
      camera.updateProjectionMatrix();
    }
    readLens();
    aim(to, wanted);
    const swung = descending ? 1 : k;
    view.bearingRad = from.bearingRad + wrapRad(to.bearingRad - from.bearingRad) * swung;
    view.distanceM = lerp(from.distanceM, to.distanceM, swung);
    view.heightM = lerp(from.heightM, to.heightM, swung);
    view.acrossFrac = lerp(from.acrossFrac, to.acrossFrac, swung);
    view.capFrac = lerp(from.capFrac, to.capFrac, swung);
    const { bearingRad } = view;
    if (!still) view.bearingRad += SWAY_RAD * Math.sin(clockS * SWAY_PER_S);
    const [xM, zM] = walksIn ? wanted.atM : [input.xM, input.zM];
    frameHim(pose, xM, zM, FLOOR_TOP_M, view, lens);
    view.bearingRad = bearingRad;
    poseM.set(pose.xM, pose.yM, pose.zM);
    poseTurn.setFromEuler(euler.set(pose.pitchRad, -pose.yawRad, 0, 'YXZ'));
    if (descending) {
      camera.position.lerpVectors(startM, poseM, k);
      camera.quaternion.slerpQuaternions(startTurn, poseTurn, k);
    } else {
      camera.position.copy(poseM);
      camera.quaternion.copy(poseTurn);
    }
    camera.updateMatrixWorld();
    controls.target.copy(camera.position).addScaledVector(ahead.set(0, 0, -1).applyQuaternion(camera.quaternion), AHEAD_M);
  };

  /**
   * Puts the label of the machine he shows where the viewer reads it: inside the picture, for a tall machine's stands over
   * its top edge, under the corners that are taken, and over his head rather than before his face.
   */
  const placeLabel = (anchorM: THREE.Vector3 | undefined): THREE.Vector3 | null => {
    if (!anchorM) return null;
    labelM.copy(anchorM).project(camera);
    if (labelM.z > 1) return null; // behind the camera
    const { clamp } = THREE.MathUtils;
    const widthPx = canvas.clientWidth || 1;
    const heightPx = canvas.clientHeight || 1;
    const { coveredPx, cornersPx } = cue;
    const { width, height, gap } = LABEL_PX;
    const leftPx = coveredPx.left + gap;
    const rightPx = widthPx - coveredPx.right - gap;
    const xPx = clamp(((labelM.x + 1) / 2) * widthPx, leftPx, rightPx);
    // It is centred on its point where there is room for that. From here to there it may reach, if it is as long as they get.
    const fromPx = clamp(xPx - width / 2, leftPx, Math.max(leftPx, rightPx - width));
    const toPx = fromPx + width;
    /** How far it has to give way: 0 from GIVE_WAY_PX before the two meet, 1 once they do. */
    const meets = (overlapPx: number): number => clamp(1 + overlapPx / GIVE_WAY_PX, 0, 1);
    const cornerPx = Math.max(
      cornersPx.left.height * meets(cornersPx.left.width + gap - fromPx),
      cornersPx.right.height * meets(toPx - (widthPx - cornersPx.right.width - gap)),
    );
    let footPx = ((1 - labelM.y) / 2) * heightPx;
    headM.set(input.xM, FLOOR_TOP_M + CAP_TOP_M, input.zM).project(camera);
    const headPx = ((headM.x + 1) / 2) * widthPx;
    const halfPx = HEAD_HALF_FRAC * heightPx;
    const overCapPx = ((1 - headM.y) / 2 - OVER_CAP_FRAC) * heightPx;
    if (headM.z <= 1) footPx = lerp(footPx, Math.min(footPx, overCapPx), meets(Math.min(toPx - (headPx - halfPx), headPx + halfPx - fromPx)));
    footPx = Math.max(Math.min(footPx, heightPx - coveredPx.bottom - gap), Math.max(coveredPx.top, cornerPx) + gap + height);
    near.labelCentre.set((xPx - fromPx) / width, 1);
    return labelM.set((2 * xPx) / widthPx - 1, 1 - (2 * footPx) / heightPx, labelM.z).unproject(camera);
  };

  /** Turns him; returns how far he still is from facing that way. */
  const turnTo = (rad: number, dtS: number): number => {
    const share = reducedMotion.matches ? 1 : 1 - Math.exp(-TURN_PER_S * dtS);
    input.headingRad = wrapRad(input.headingRad + wrapRad(rad - input.headingRad) * share);
    return Math.abs(wrapRad(rad - input.headingRad));
  };
  /** One step to a point, slower over the last of the way; true once he is there. */
  const walkTo = ([xM, zM]: readonly [xM: number, zM: number], dtS: number): boolean => {
    const dxM = xM - input.xM;
    const dzM = zM - input.zM;
    const wayM = Math.hypot(dxM, dzM);
    const wantedMps = WALK_MPS * Math.min(1, Math.max(0.3, wayM / SLOW_M));
    input.speedMps += (wantedMps - input.speedMps) * (1 - Math.exp(-8 * dtS));
    const stepM = input.speedMps * dtS;
    if (wayM <= stepM + 0.01) {
      input.xM = xM;
      input.zM = zM;
      return true;
    }
    input.xM += (dxM / wayM) * stepM;
    input.zM += (dzM / wayM) * stepM;
    turnTo(Math.atan2(dxM, -dzM), dtS);
    return false;
  };
  const bearingTo = (point: THREE.Vector3): number => Math.atan2(point.x - input.xM, -(point.z - input.zM));

  /** Puts him a few steps from a place, on his way to it; where the picture shows no way in, he already stands there. */
  const setOut = ({ atM, fromM, bearingDeg }: ShotView): void => {
    const start = (reducedMotion.matches ? null : fromM) ?? atM;
    [input.xM, input.zM] = start;
    input.speedMps = start === atM ? 0 : WALK_MPS;
    input.headingRad = start === atM ? THREE.MathUtils.degToRad(bearingDeg) : Math.atan2(atM[0] - start[0], -(atM[1] - start[1]));
    offM = fromM ?? offM;
    walksIn = true;
  };
  /** The camera comes to him, from wherever it is now. */
  const takeCamera = (): void => {
    hasCamera = !state.viewerHas;
    descending = !reducedMotion.matches;
    startM.copy(camera.position);
    startTurn.copy(camera.quaternion);
    startFovDeg = camera.fov;
    if (place) aim(from, place);
    glideS = 0;
  };
  const comeIn = (views: Shot): void => {
    machineId = cue.machineId;
    place = (machineId !== null ? views[machineId] : undefined) ?? Object.values(views)[0] ?? null;
    if (!place) return;
    offM = place.atM;
    setOut(place);
    input.gesture = 'rest';
    input.showM = null;
    input.mouth = 0;
    boy.object.visible = true;
    meeting = cue.doing === 'greet';
    shownS = 0;
    takeCamera();
    enter('coming');
  };
  const leave = (): void => {
    state.thereAt = 0;
    hasCamera = false;
    if (phase !== 'coming' && phase !== 'there') return;
    input.gesture = 'rest';
    input.showM = null;
    input.lookM = null;
    input.mouth = 0;
    enter('leaving');
  };

  /** What he does at a stop: he goes to the machine he talks about, shows it, and talks or greets, turned to the viewer. */
  const stand = (views: Shot, dtS: number): void => {
    if (place && input.xM === place.atM[0] && input.zM === place.atM[1]) {
      walksIn = false;
      if (cue.machineId !== null && cue.machineId !== machineId) {
        const next = views[cue.machineId] ?? place;
        const walks = machineId === null || walksTo(views, machineId, cue.machineId);
        machineId = cue.machineId;
        meeting = false;
        shownS = 0;
        if (walks) {
          const wayM = Math.hypot(next.atM[0] - input.xM, next.atM[1] - input.zM);
          if (wayM > 0) offM = place.atM;
          glide(wayM / WALK_MPS);
        } else {
          setOut(next);
          cut(next);
        }
        place = next;
      } else if (cue.doing === 'greet' && !meeting) {
        meeting = true;
        glide(0);
      }
    }
    input.mouth = cue.mouth;
    input.lookM = camera.position;
    input.showM = null;
    if (place && !reducedMotion.matches && !walkTo(place.atM, dtS)) {
      input.gesture = 'rest';
      return;
    }
    if (place) [input.xM, input.zM] = place.atM;
    input.speedMps = 0;
    const machineM = (cue.machineId !== null && cue.doing !== 'greet' && machinesM.get(cue.machineId)) || null;
    if (machineM && cue.doing === 'talk') shownS += dtS;
    const showing = machineM !== null && cue.doing === 'talk' && shownS < SHOW_S;
    input.gesture = showing ? 'show' : cue.doing;
    input.showM = machineM;
    if (showing && shownS < GLANCE_S) input.lookM = machineM;
    const viewerRad = bearingTo(camera.position);
    const asideRad = machineM ? Math.sign(wrapRad(bearingTo(machineM) - viewerRad)) * (showing ? SHOW_TURN_RAD : TALK_TURN_RAD) : 0;
    if (turnTo(viewerRad + asideRad, dtS) < FACING_RAD) state.thereAt = stop;
  };

  return {
    begin() {
      on = true;
    },
    end() {
      on = false;
    },
    letGo() {
      state.viewerHas = true;
      hasCamera = false;
    },
    update(dtS, flying) {
      clockS += dtS;
      phaseS += dtS;
      if (!on) {
        if (hasCamera && !flying && stage !== null) onLeft(stage);
        leave();
        stop = 0;
        state.viewerHas = false;
      } else if (cue.stop !== stop) {
        leave();
        stop = cue.stop;
        stage = cue.stage;
        shot = stage === null ? null : SHOTS[stage];
        state.viewerHas = false;
        wideS = 0;
      }
      if (cue.follow !== follow) {
        follow = cue.follow;
        state.viewerHas = false;
        if (phase === 'coming' || phase === 'there') takeCamera();
      }
      if (on && shot && phase !== 'coming' && phase !== 'there') {
        wideS = flying ? 0 : wideS + dtS;
        if (!flying && (wideS >= WIDE_S || reducedMotion.matches)) comeIn(shot);
      }
      if (phase === 'coming' && place) {
        input.lookM = camera.position;
        if (walkTo(place.atM, dtS)) {
          walksIn = false;
          enter('there');
        }
      }
      if (phase === 'there' && shot) stand(shot, dtS);
      if (phase === 'leaving' && (reducedMotion.matches || phaseS > LEAVE_S || walkTo(offM, dtS))) {
        boy.object.visible = false;
        enter('away');
      }
      if (hasCamera && place) moveCamera(place, dtS);
      if (boy.object.visible) boy.update(dtS, input);
      return hasCamera;
    },
    get near() {
      if ((phase !== 'coming' && phase !== 'there') || Math.hypot(camera.position.x - input.xM, camera.position.z - input.zM) > NEAR_HIM_M) return null;
      near.xM = input.xM;
      near.zM = input.zM;
      near.machineId = cue.machineId;
      near.labelM = cue.machineId === null ? null : placeLabel(labelAnchorsM.get(cue.machineId));
      return near;
    },
    debugState: () => ({ phase, stage, xM: input.xM, zM: input.zM, camera: hasCamera, machineId }),
    dispose: () => boy.dispose(),
  };
}

// The guided tour in the 3D view (phase 35, D46), led by Vina or by Dara (phase 36, D49). At each stop the camera first
// flies to the stage's wide view, as on every tour (cameraFlight.ts); then it comes down to the guide, who walks in and
// turns to the viewer. From then on the screen's side speaks (src/ui/guide); here the guide moves mouth and hands, walks
// from machine to machine while talking and shows each, and the camera goes along; where the next machine is too far, the
// picture cuts to it, as in a film. It cuts to close-ups too (phase 37, D54): the guide talks on, and the camera moves
// slowly past the machine. As the tour goes on the guide walks off, and comes in again at the next stage. This module
// loads when a guided tour first starts.
import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { GuideId, GuideLink, StageId } from '../../contracts';
import type { Equipment } from '../equipment';
import type { LabelsNear } from '../equipmentLabels';
import { createShell, type Shell } from '../hall/shell';
import { FLOOR_TOP_M } from '../layout';
import { createGuideFigure, type FigureInput, type GuideFigure } from './guideFigure';
import { CAP_TOP_M } from './guideSkeleton';
import { CLOSE_UPS, nearAt, turnAt, wayAt, type CloseUpView } from './closeUps';
import { distanceFor, frameGuide, framePoint, wrapRad, type CameraPose, type Framing, type Lens } from './framing';
import { SHOTS, walksTo, type Shot, type ShotView } from './shots';

/** The stage's wide view stands this long before the camera comes down to the guide. */
const WIDE_S = 0.55;
/** The camera's lens beside the guide, wider than the overview's: the figure fills as much of the picture, with more of the plant. */
const FOV_DEG = 46;
/** The camera's way down to the guide, and its way round from one machine to the next, if the guide's takes no longer. */
const DOWN_S = 1.9;
const SWING_S = 1.7;
/** A child's quick walk, slower over the last of the way; the turn to the viewer takes about half a second. */
const WALK_MPS = 1.35;
const SLOW_M = 0.55;
const TURN_PER_S = 7;
/** This near to facing the viewer the guide may speak. */
const FACING_RAD = 0.6;
/** The guide walks off as the camera leaves, and after this long is gone. */
const LEAVE_S = 2.2;
/** The guide shows a machine for so long, half turned to it, and first looks at it too; then talks on, still a little to it. */
const SHOW_S = 2.6;
const GLANCE_S = 1.1;
const SHOW_TURN_RAD = 0.42;
const TALK_TURN_RAD = 0.16;
/** To say hello and goodbye the guide stands nearer, and more in the middle. */
const MEET = { distanceM: 2.75, heightM: 1.42, acrossFrac: 0.16, capFrac: 0.5 } as const;
/** The camera is never quite still: it drifts this far to either side, and comes this much nearer while the guide talks at a machine. */
const SWAY_RAD = 0.022;
const SWAY_PER_S = 0.33;
const NEARER = 0.09;
const NEARER_S = 9;
/** A close-up's machine is this high in what the cards leave free: 0 is the middle. */
const CLOSE_UP_FRAC = 0.04;
/** Where the orbit controls look: what they turn round once the viewer takes the camera. */
const AHEAD_M = 3.4;
/**
 * The label of the machine that is shown is at most this large, larger in a large view (labels.css), and keeps this far from
 * the picture's edges and what covers it.
 */
const LABEL_PX = { small: { width: 260, height: 22 }, large: { width: 330, height: 29 }, gap: 8 } as const;
const LARGE_VIEW_PX = 700;
/** It gives way to a corner that is taken, and to the guide's head, over this many pixels on the way to them: it never jumps. */
const GIVE_WAY_PX = 40;
/** Half the head's width, and how far over the cap the label's foot is, in parts of the picture's height. */
const HEAD_HALF_FRAC = 0.075;
const OVER_CAP_FRAC = 0.1;
/** Further off than this the camera sees the plant and not the guide: every machine has its label again. */
const NEAR_GUIDE_M = 14;

type Phase = 'away' | 'coming' | 'there' | 'leaving';

export interface GuideModeOptions {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  equipment: readonly Equipment[];
  link: GuideLink;
  /** The picture is about to cut to another one: the camera, and who is in the picture, still are as they were. */
  onCut(): void;
  /** The tour is over, and the camera had been with the guide and is not flying. (Motion reduced, it never flies: it may be somewhere else already.) */
  onLeft(stage: StageId): void;
}

export interface GuideDebug {
  who: GuideId | null;
  phase: Phase;
  stage: StageId | null;
  xM: number;
  zM: number;
  /** Whether the camera is the guide's now, and not the viewer's or on its way. */
  camera: boolean;
  machineId: string | null;
  /** The machine that is shown near to, without the guide. */
  closeUp: string | null;
}

export interface GuideMode {
  /** Who leads the tour that begins: each guide's body is made for the first of theirs. */
  begin(who: GuideId): void;
  /** Takes effect with the next update: a tour that begins again before that goes on as if nothing had been. */
  end(): void;
  /** The viewer has taken the camera: it is theirs until the next stop, or until they give it back (GuideCue.follow). */
  letGo(): void;
  /** Every frame, after the flight's; `flying` while the camera is on its way to a wide view. True while the camera is the guide's. */
  update(dtS: number, flying: boolean): boolean;
  /** Where the guide stands while the camera is near, or the machine in a close-up, for the shadows and the labels; else null. */
  readonly near: LabelsNear | null;
  /** The building round the plant follows the theme. */
  applyTheme(): void;
  debugState(): GuideDebug;
  dispose(): void;
}

const ease = (k: number): number => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

export function createGuideMode({ scene, camera, controls, equipment, link, onCut, onLeft }: GuideModeOptions): GuideMode {
  const { cue, state } = link;
  const canvas = controls.domElement as HTMLElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  /** The building round the plant, there as long as a tour lasts (phase 37, D52). */
  let building: Shell | null = null;
  const figures = new Map<GuideId, GuideFigure>();
  /** Who leads the tour now, or led the last one. */
  let who: GuideId | null = null;
  let figure: GuideFigure | null = null;
  const show = (visible: boolean): void => {
    if (figure) figure.object.visible = visible;
  };
  const machinesM = new Map(equipment.map(({ id, labelAnchorM: [xM, yM, zM] }) => [id, new THREE.Vector3(xM, yM * 0.62, zM)]));

  let on = false;
  let clockS = 0;
  let phase: Phase = 'away';
  let phaseS = 0;
  /** The stop the guide is at or on the way to (GuideCue.stop), and its shot. */
  let stop = 0;
  let stage: StageId | null = null;
  let shot: Shot | null = null;
  /** Since when the camera has stood in the stage's wide view, before the guide comes. */
  let wideS = 0;
  /** Where the guide came from last: that way they walk off. */
  let offM: readonly [xM: number, zM: number] = [0, 0];
  let hasCamera = false;
  /** How often the viewer had given the camera back, when last looked at. */
  let follow = 0;
  /** The guide is walking into a picture that already waits, and the camera does not go along. */
  let walksIn = false;
  /** The machine the guide stands at or is on the way to; until one is named, the stop's first. */
  let machineId: string | null = null;
  let place: ShotView | null = null;
  /** The guide says hello or goodbye: the camera is nearer. */
  let meeting = false;
  /** Since when the machine has been shown, from when the guide stood there. */
  let shownS = 0;
  /** The close-up that is the picture now, and since when. */
  let closeUp: CloseUpView | null = null;
  let closeUpS = 0;
  /** The machine of the last close-up, until the picture is the guide's again: the viewer may have taken the camera there. */
  let beside: { id: string; xM: number; zM: number; withinM: number } | null = null;
  /** Where the guide's own camera is, or was before a close-up: there they look, and there the picture comes back to. */
  const viewerM = new THREE.Vector3();
  /** Whether the picture has been kept for the fade in this frame. */
  let kept = false;
  const beforeCut = (): void => {
    if (!hasCamera || kept) return;
    kept = true;
    onCut();
  };
  const input: FigureInput = { xM: 0, zM: 0, headingRad: 0, speedMps: 0, gesture: 'rest', showM: null, lookM: null, mouth: 0 };
  const near = { xM: 0, zM: 0, machineId: null as string | null, withinM: 0, labelM: null as THREE.Vector3 | null, labelCentre: new THREE.Vector2(0.5, 1) };
  const labelAnchorsM = new Map(equipment.map(({ id, labelAnchorM }) => [id, new THREE.Vector3(...labelAnchorM)]));
  const labelM = new THREE.Vector3();
  const headM = new THREE.Vector3();

  const enter = (next: Phase): void => {
    phase = next;
    phaseS = 0;
  };

  // The camera: it glides from the view it had (`from`) to the one it should have (`to`). On the way down to the guide it comes
  // from wherever the flight has left it instead (`startM`, `startTurn`).
  const view: Framing = { bearingRad: 0, distanceM: 1, heightM: 1, acrossFrac: 0, capFrac: 0 };
  const from: Framing = { ...view };
  const to: Framing = { ...view };
  const closeUpFraming: Framing = { ...view, capFrac: CLOSE_UP_FRAC };
  let glideS = 0;
  let glideLongS = SWING_S;
  /** How long the camera has stood by the guide since then, as it comes slowly nearer. */
  let stoodS = 0;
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
  /** Sets off to another view, from where the camera is now; `longS` is how long the guide walks meanwhile. */
  const glide = (longS: number): void => {
    if (descending) {
      startM.copy(camera.position);
      startTurn.copy(camera.quaternion);
      startFovDeg = camera.fov;
    } else Object.assign(from, view);
    glideS = 0;
    glideLongS = Math.max(SWING_S, longS);
    stoodS = 0;
  };
  /** Cuts to another view at once. */
  const cut = (wanted: ShotView): void => {
    descending = false;
    aim(from, wanted);
    glideS = SWING_S;
    glideLongS = SWING_S;
    stoodS = 0;
  };
  const setLens = (fovDeg: number): void => {
    if (camera.fov !== fovDeg) {
      camera.fov = fovDeg;
      camera.updateProjectionMatrix();
    }
    readLens();
  };
  /** The camera is where it should be: what the orbit controls turn round lies straight ahead of it. */
  const settle = (aheadM: number): void => {
    camera.updateMatrixWorld();
    controls.target.copy(camera.position).addScaledVector(ahead.set(0, 0, -1).applyQuaternion(camera.quaternion), aheadM);
  };
  /** Frames the guide where they are; as they walk into a picture, where they will stand. */
  const moveCamera = (wanted: ShotView, dtS: number): void => {
    const still = reducedMotion.matches;
    glideS += dtS;
    const k = still ? 1 : ease(Math.min(1, glideS / (descending ? DOWN_S : glideLongS)));
    if (k >= 1) descending = false;
    setLens(descending ? lerp(startFovDeg, FOV_DEG, k) : FOV_DEG);
    aim(to, wanted);
    const swung = descending ? 1 : k;
    if (k >= 1 && !walksIn) stoodS += dtS;
    view.bearingRad = from.bearingRad + wrapRad(to.bearingRad - from.bearingRad) * swung;
    view.distanceM = lerp(from.distanceM, to.distanceM, swung) * (still ? 1 : 1 - NEARER * Math.tanh(stoodS / NEARER_S));
    view.heightM = lerp(from.heightM, to.heightM, swung);
    view.acrossFrac = lerp(from.acrossFrac, to.acrossFrac, swung);
    view.capFrac = lerp(from.capFrac, to.capFrac, swung);
    const { bearingRad } = view;
    if (!still) view.bearingRad += SWAY_RAD * Math.sin(clockS * SWAY_PER_S);
    const [xM, zM] = walksIn ? wanted.atM : [input.xM, input.zM];
    frameGuide(pose, xM, zM, FLOOR_TOP_M, view, lens);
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
    settle(AHEAD_M);
    viewerM.copy(camera.position);
  };
  /** The close-up: the camera moves slowly past the machine. */
  const moveCloseUp = (shown: CloseUpView, dtS: number): void => {
    glideS += dtS;
    closeUpS += dtS;
    setLens(FOV_DEG);
    const way = reducedMotion.matches ? 0 : wayAt(closeUpS);
    const { lookM: [xM, overFloorM, zM], bearingDeg, distanceM, roomM, heightM } = shown;
    closeUpFraming.bearingRad = THREE.MathUtils.degToRad(bearingDeg + turnAt(way, shown));
    closeUpFraming.distanceM = distanceFor(distanceM, roomM, camera.aspect) * nearAt(way);
    closeUpFraming.heightM = heightM;
    framePoint(pose, xM, overFloorM, zM, FLOOR_TOP_M, closeUpFraming, lens);
    camera.position.set(pose.xM, pose.yM, pose.zM);
    camera.quaternion.setFromEuler(euler.set(pose.pitchRad, -pose.yawRad, 0, 'YXZ'));
    settle(closeUpFraming.distanceM);
  };
  /** Cuts to a close-up, or from it back to the guide (null). If the viewer has taken the camera, it stays with the machine. */
  const showCloseUp = (shown: CloseUpView | null): void => {
    if (shown === closeUp) return;
    beforeCut();
    closeUp = shown;
    closeUpS = 0;
    if (shown && cue.closeUp !== null) beside = { id: cue.closeUp, xM: shown.lookM[0], zM: shown.lookM[2], withinM: Math.max(NEAR_GUIDE_M, 1.4 * shown.roomM) };
    else if (hasCamera) beside = null;
    show(shown === null);
  };
  /** The close-up that the talk asks for: once the guide has shown the machine they talk about, and with the camera theirs. */
  const wantedCloseUp = (): CloseUpView | null => {
    if (cue.closeUp === null || stage === null || phase !== 'there' || !hasCamera || descending) return null;
    if (cue.machineId !== null && (cue.machineId !== machineId || shownS < SHOW_S)) return null;
    return CLOSE_UPS[stage]?.[cue.closeUp] ?? null;
  };

  /**
   * Puts the label of the machine that is shown where the viewer reads it: inside the picture, for a tall machine's stands
   * over its top edge, under the corners that are taken, and over the guide's head rather than before the face.
   */
  const placeLabel = (anchorM: THREE.Vector3 | undefined): THREE.Vector3 | null => {
    if (!anchorM) return null;
    labelM.copy(anchorM).project(camera);
    if (labelM.z > 1) return null; // behind the camera
    const { clamp } = THREE.MathUtils;
    const widthPx = canvas.clientWidth || 1;
    const heightPx = canvas.clientHeight || 1;
    const { coveredPx, cornersPx } = cue;
    const { gap } = LABEL_PX;
    const { width, height } = LABEL_PX[widthPx >= LARGE_VIEW_PX ? 'large' : 'small'];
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

  /** Turns the guide; returns how far they still are from facing that way. */
  const turnTo = (rad: number, dtS: number): number => {
    const share = reducedMotion.matches ? 1 : 1 - Math.exp(-TURN_PER_S * dtS);
    input.headingRad = wrapRad(input.headingRad + wrapRad(rad - input.headingRad) * share);
    return Math.abs(wrapRad(rad - input.headingRad));
  };
  /** One step to a point, slower over the last of the way; true once the guide is there. */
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

  /** Puts the guide a few steps from a place, on the way to it; where the picture shows no way in, they already stand there. */
  const setOut = ({ atM, fromM, bearingDeg }: ShotView): void => {
    const start = (reducedMotion.matches ? null : fromM) ?? atM;
    [input.xM, input.zM] = start;
    input.speedMps = start === atM ? 0 : WALK_MPS;
    input.headingRad = start === atM ? THREE.MathUtils.degToRad(bearingDeg) : Math.atan2(atM[0] - start[0], -(atM[1] - start[1]));
    offM = fromM ?? offM;
    walksIn = true;
  };
  /** The camera comes to the guide, from wherever it is now. */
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
    show(true);
    meeting = cue.doing === 'greet';
    shownS = 0;
    takeCamera();
    enter('coming');
  };
  const leave = (): void => {
    state.thereAt = 0;
    hasCamera = false;
    if (phase !== 'coming' && phase !== 'there') return;
    closeUp = null;
    beside = null;
    show(true);
    input.gesture = 'rest';
    input.showM = null;
    input.lookM = null;
    input.mouth = 0;
    enter('leaving');
  };

  /** At a stop: the guide goes to the machine they talk about, shows it, and talks or greets, turned to the viewer. */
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
          beforeCut();
          setOut(next);
          cut(next);
        }
        place = next;
      } else if (cue.doing === 'greet' && !meeting) {
        meeting = true;
        glide(0);
      }
    }
    // In a close-up the guide goes on facing the camera that they will be seen by again.
    const eyeM = closeUp ? viewerM : camera.position;
    input.mouth = cue.mouth;
    input.lookM = eyeM;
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
    const viewerRad = bearingTo(eyeM);
    const asideRad = machineM ? Math.sign(wrapRad(bearingTo(machineM) - viewerRad)) * (showing ? SHOW_TURN_RAD : TALK_TURN_RAD) : 0;
    if (turnTo(viewerRad + asideRad, dtS) < FACING_RAD) state.thereAt = stop;
  };

  return {
    begin(next) {
      on = true;
      building ??= createShell();
      building.applyTheme();
      scene.add(building.object);
      if (next === who) return;
      // Another one: the one before is gone at once, and the one who comes walks in like at a new stop.
      show(false);
      hasCamera = false;
      stop = 0;
      state.thereAt = 0;
      enter('away');
      who = next;
      figure = figures.get(next) ?? null;
      if (figure) return;
      figure = createGuideFigure(next);
      show(false);
      scene.add(figure.object);
      figures.set(next, figure);
    },
    end() {
      on = false;
      building?.object.removeFromParent();
    },
    letGo() {
      state.viewerHas = true;
      hasCamera = false;
    },
    update(dtS, flying) {
      clockS += dtS;
      phaseS += dtS;
      kept = false;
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
      showCloseUp(wantedCloseUp());
      if (phase === 'leaving' && (reducedMotion.matches || phaseS > LEAVE_S || walkTo(offM, dtS))) {
        show(false);
        enter('away');
      }
      if (hasCamera && closeUp) moveCloseUp(closeUp, dtS);
      else if (hasCamera && place) moveCamera(place, dtS);
      building?.seenFrom(camera.position.y);
      if (figure?.object.visible) figure.update(dtS, input);
      return hasCamera;
    },
    get near() {
      if (phase !== 'coming' && phase !== 'there') return null;
      const { xM, zM } = beside ?? input;
      if (Math.hypot(camera.position.x - xM, camera.position.z - zM) > (beside?.withinM ?? NEAR_GUIDE_M)) return null;
      near.xM = xM;
      near.zM = zM;
      near.machineId = beside?.id ?? cue.machineId;
      near.labelM = near.machineId === null ? null : placeLabel(labelAnchorsM.get(near.machineId));
      return near;
    },
    applyTheme: () => building?.applyTheme(),
    debugState: () => ({ who, phase, stage, xM: input.xM, zM: input.zM, camera: hasCamera, machineId, closeUp: closeUp && beside ? beside.id : null }),
    dispose() {
      for (const each of figures.values()) each.dispose();
      building?.dispose();
    },
  };
}

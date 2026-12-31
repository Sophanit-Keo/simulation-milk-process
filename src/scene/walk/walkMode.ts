// The QA walk (phase 33, D39–D41): the inspector in the plant, what stands in their way, the way to the next check and
// the viewer's eyes. world.ts loads it when the viewer first asks for the walk, and lends it the camera while it runs.
// It reads the controls from the link's input and writes where the inspector is into its state (contracts/walk.ts).
import * as THREE from 'three';
import { releaseWalkInput, type ViewBus, type ViewEvent, type WalkHall, type WalkLink, type WalkMachine, type WalkSample } from '../../contracts';
import type { Equipment } from '../equipment';
import { ZONES } from '../layout';
import { createWalkEyes } from './cameras';
import { createGuides } from './guides';
import { createInspector } from './inspector';
import { createPlantCells, drives, STREAM_IDS } from './plantCells';
import { isReached, reachableCells, REACH_M, standingSpots } from './reach';
import { findRoute, routeLengthM, type RouteEnd } from './route';
import { BUILDING_BOUNDS, createShell } from '../hall/shell';
import { createWalker, headingOf, RUN_MPS, WALK_MPS, wrapRad } from './walker';
import { createWalkGrid, type PointXZ } from './walkGrid';

/** They come in by the milk reception, where the round begins: in the aisle, the silos to their left and the separator ahead. */
const START = { xM: -54, zM: -0.2, headingRad: -0.1 } as const;
/** Brought to a machine, they stand this many steps back from it, or as many as there is room for. */
const STEPS_BACK_M = [3, 2.4, 1.8, 1.2, 0.6];

/** What moves in the plant is read again this often: a forklift drives 1 m meanwhile. */
const MOVING_EVERY_S = 0.5;
/** The models load in their own time, and stand a little differently from the grey boxes they replace. */
const MODELS_EVERY_S = 1;
/** The way to the goal is checked against where they are this often, and worked out anew once they have left it. */
const GUIDE_EVERY_S = 0.25;
/** Held up on the way by themselves, they look for another way this many times. */
const TRIES = 3;
/**
 * They look at a machine from the best place there is (reach.ts), unless the best on another side, at most this much worse,
 * saves them a detour: at least so many metres of walking, and one more for each metre that it is worse.
 */
const OTHER_SIDE_M = 4;
const DETOUR_M = 6;

/** ← and → turn the view this fast, a third of the way round in a second. */
const TURN_RAD_PER_S = 2.1;
/** How fast the view swings round behind them: on their own way, beside a machine they inspect, and led by the viewer. */
const SWING_AUTO_PER_S = 2.4;
const SWING_INSPECT_PER_S = 2.2;
const SWING_LED_PER_S = 1.1;
/** A machine they already have on the card stays theirs a little beyond REACH_M, so a step back does not close it. */
const KEEP_WITHIN_M = 2.7;
/** Up against the machine on the card they step back from it, for a moment at most, till the raised hand has room. */
const ARM_ROOM_M = 0.62;
const STEP_BACK_MPS = 0.7;
const STEP_BACK_S = 0.9;
/** Which machine they mean: the nearest, less one that lies to their back (worth this many metres), more the goal's. */
const BEHIND_COST_M = 1.1;
const GOAL_WORTH_M = 0.8;
const SAME_WORTH_M = 0.2;
/** The head turns this far to look at a machine beside them. */
const LOOK_LIMIT_RAD = 1.1;
const STICK_DEAD = 0.08;
/** The top of the halls' floor, where a click on it lands. */
const FLOOR_Y_M = 0.04;

export interface WalkModeOptions {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  equipment: readonly Equipment[];
  /** What else stands in the way: the pipes. */
  fixtures: readonly THREE.Object3D[];
  bus: ViewBus;
  link: WalkLink;
}

export interface WalkMode {
  /** Puts them into the plant: by the machine `by`, or where they were left, or at START. */
  begin(by?: string): void;
  end(): void;
  /** Every view event while the walk is on: the camera, the goal and the inspection are its business. */
  handle(event: ViewEvent): void;
  /** Every frame, once the machines have moved: moves the inspector, then the camera. */
  update(realDtS: number): void;
  /** A click on the view, in normalised device coordinates: on a machine they go and inspect it, on the floor they go there. */
  click(ndc: THREE.Vector2): void;
  applyTheme(): void;
  /** For the ?debug hook: puts the inspector somewhere, so a browser test need not walk the whole plant. */
  place(xM: number, zM: number, headingRad: number): void;
  debugState(): { phase: number; sample: WalkSample | null; cameraM: number };
  dispose(): void;
}

export function createWalkMode({ scene, camera, equipment, fixtures, bus, link }: WalkModeOptions): WalkMode {
  const { input, state } = link;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const shell = createShell();
  const inspector = createInspector();
  const guides = createGuides();
  const grid = createWalkGrid(BUILDING_BOUNDS);
  const cells = createPlantCells(grid, equipment, [...fixtures, shell.solid]);
  const walker = createWalker(grid);
  const eyes = createWalkEyes(camera, grid);

  const halls: readonly WalkHall[] = ZONES.map(({ id, rect }) => ({ zone: id, ...rect }));
  /** By the machine's number in the grid (plantCells.ts): the machines one can walk up to. */
  let machines: readonly (WalkMachine | null)[] = [];
  let reached: Uint8Array = new Uint8Array(0);
  let models = -1;

  /** The next machine to look at, and the places to look at it from, the best first. */
  let goal: { machine: WalkMachine; owner: number; sides: readonly RouteEnd[] } | null = null;
  /** The way to the goal from where they stand, and which of its points comes next. */
  let guide: readonly PointXZ[] | null = null;
  let guideNext = 0;
  /** Where they are going by themselves: to the goal's machine, or to a point the viewer clicked. */
  let going: { ends: readonly RouteEnd[]; owner: number | null; triesLeft: number } | null = null;
  /** The machine they have just walked up to, told on the next frame. */
  let arrivedAt: WalkMachine | null = null;
  /** The machine on the card, and what the hand holds. */
  let inspecting: { owner: number; sample: WalkSample | null } | null = null;
  let stepBackS = 0;
  /** After an arrival they turn to the machine; the first key ends that. */
  let faceOwner: number | null = null;

  /** Where the last walk ended: the next one goes on from there. */
  let left: (PointXZ & { headingRad: number }) | null = null;

  let sinceMovingS = 0;
  let sinceModelsS = 0;
  let sinceGuideS = 0;

  /** Where the inspector is, and the viewer's camera behind them: the doors stay open while either is near (Equipment.openFor). */
  const onFoot = [
    { xM: 0, zM: 0 },
    { xM: 0, zM: 0 },
  ];
  const eyeM = new THREE.Vector3();
  const raycaster = new THREE.Raycaster();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR_Y_M);
  const floorPoint = new THREE.Vector3();

  const ownerOfId = (id: string): number => equipment.findIndex((item) => item.id === id) + 1;
  const canReach = (xM: number, zM: number): boolean => isReached(grid, reached, xM, zM);

  /** How many have taken a model for their grey box: a hero machine its own (heroes.ts), a belt the kit's (packs/conveyors.ts). */
  const modelCount = (): number => equipment.filter(({ object }) => object.getObjectByName(`${object.name}-hero`) ?? object.getObjectByName('kit')).length;

  /** Reads the plant's machines into the grid, and works out which of them can be walked up to. */
  const readPlant = (): void => {
    models = modelCount();
    grid.clear('moving'); // a forklift in the aisle shuts nothing off for good
    cells.readStill();
    const start = grid.nearestFit(START.xM, START.zM, 6) ?? START;
    reached = reachableCells(grid, start);
    const found = equipment.map((item, i): WalkMachine | null => {
      const [xM, , zM] = item.labelAnchorM;
      if (STREAM_IDS.includes(item.id) || drives(item) || standingSpots(grid, reached, i + 1, { xM, zM }, 0).length === 0) return null;
      return { id: item.id, label: item.label, stage: item.stage, xM, zM };
    });
    machines = [null, ...found];
    state.machines = found.filter((machine) => machine !== null);
    cells.readMoving();
    sinceMovingS = 0;
  };

  /** The places to look at a machine from, the best on each side of it, the best of all first. */
  const sidesOf = (owner: number): readonly RouteEnd[] => {
    const machine = machines[owner];
    if (!machine) return [];
    const sides = standingSpots(grid, reached, owner, machine, OTHER_SIDE_M);
    return sides.map(({ xM, zM, costM }, i) => ({ xM, zM, extraM: i === 0 ? 0 : DETOUR_M + costM - sides[0].costM }));
  };
  const routeTo = (ends: readonly RouteEnd[]): readonly PointXZ[] | null => {
    const from = grid.nearestFit(walker.at.xM, walker.at.zM, 1);
    // A pallet or a forklift may stand there just now.
    const free = ends.flatMap(({ xM, zM, extraM }) => {
      const end = grid.nearestFit(xM, zM, 2.5, canReach);
      return end ? [{ ...end, extraM }] : [];
    });
    return from && findRoute(grid, from, free);
  };
  /** The way to the goal from here, round it only where that is worth the walk; the light on the floor marks its end. */
  const findGuide = (): void => {
    guide = goal && routeTo(goal.sides);
    guideNext = 0;
    sinceGuideS = 0;
    guides.showGoal(guide?.at(-1) ?? goal?.sides.at(0) ?? null);
  };

  const stop = (): void => {
    going = null;
    walker.follow(null);
    guides.showPoint(null);
  };
  /** Sets them on their way by themselves, to one of `ends`; `owner` is the machine there. */
  const goTo = (ends: readonly RouteEnd[], owner: number | null, route: readonly PointXZ[] | null): void => {
    stop();
    inspecting = null;
    faceOwner = null;
    state.heldUp = route === null;
    if (!route) return;
    going = { ends, owner, triesLeft: TRIES };
    walker.follow(route);
    if (owner === null) guides.showPoint(route[route.length - 1]);
  };

  let nearOwner = 0;
  let nearCost = Infinity;
  let nearXM = 0;
  let nearZM = 0;
  let facingRad = 0;
  /** Which machine in reach they mean (WalkGrid.ownersNear's visitor; one function for every frame). */
  const consider = (owner: number, distanceM: number, cellXM: number, cellZM: number): void => {
    const machine = machines[owner];
    if (!machine) return;
    const onCard = inspecting?.owner === owner;
    if (distanceM > REACH_M && !onCard) return;
    const turn = Math.abs(wrapRad(headingOf(cellXM - walker.at.xM, cellZM - walker.at.zM) - facingRad));
    let cost = distanceM + (BEHIND_COST_M * (1 - Math.cos(turn))) / 2;
    if (goal?.owner === owner) cost -= GOAL_WORTH_M;
    if (state.machineId === machine.id) cost -= SAME_WORTH_M;
    if (onCard) cost = -Infinity;
    if (cost >= nearCost) return;
    nearCost = cost;
    nearOwner = owner;
    nearXM = cellXM;
    nearZM = cellZM;
  };

  /** The nearest cell of the machine they look at, and how far it is; Infinity for none. */
  let faceXM = 0;
  let faceZM = 0;
  let faceM = Infinity;
  const facePoint = (owner: number, distanceM: number, cellXM: number, cellZM: number): void => {
    if (owner !== (inspecting?.owner ?? faceOwner)) return;
    faceM = distanceM;
    faceXM = cellXM;
    faceZM = cellZM;
  };
  /**
   * The way to the machine they look at, or null for none: halfway between its nearest cell and its label, so they turn to
   * the machine's body rather than to the corner of it beside them.
   */
  const machineFaceRad = (): number | null => {
    const owner = inspecting?.owner ?? faceOwner;
    const machine = owner === null ? null : machines[owner];
    faceM = Infinity;
    if (!machine) return null;
    grid.ownersNear(walker.at.xM, walker.at.zM, KEEP_WITHIN_M, facePoint);
    if (faceM === Infinity) return null;
    const cellRad = headingOf(faceXM - walker.at.xM, faceZM - walker.at.zM);
    const labelRad = headingOf(machine.xM - walker.at.xM, machine.zM - walker.at.zM);
    return wrapRad(cellRad + wrapRad(labelRad - cellRad) / 2);
  };

  const setGoal = (id: string | null, go: boolean): void => {
    const owner = id === null ? 0 : ownerOfId(id);
    const machine = machines[owner] ?? null;
    goal = machine && { machine, owner, sides: sidesOf(owner) };
    findGuide();
    if (!go || !goal) return;
    if (state.machineId === goal.machine.id) {
      stop();
      faceOwner = goal.owner;
      arrivedAt = goal.machine;
      return;
    }
    goTo(goal.sides, goal.owner, guide);
  };

  /** Keeps the way to the goal in step with where they walk: past its corners, and anew once they have left it. */
  const refreshGuide = (): void => {
    if (!goal) return;
    const { xM, zM } = walker.at;
    if (guide && grid.clearWalk(xM, zM, guide[guideNext].xM, guide[guideNext].zM)) {
      while (guideNext < guide.length - 1 && grid.clearWalk(xM, zM, guide[guideNext + 1].xM, guide[guideNext + 1].zM)) guideNext++;
    } else findGuide();
  };

  const zoneAt = (xM: number, zM: number): WalkHall | null => {
    for (const hall of halls) if (xM >= hall.xMinM && xM <= hall.xMaxM && zM >= hall.zMinM && zM <= hall.zMaxM) return hall;
    return null;
  };

  const writeState = (): void => {
    const { xM, zM } = walker.at;
    state.xM = xM;
    state.zM = zM;
    state.headingRad = walker.headingRad;
    state.viewRad = eyes.viewRad;
    state.speedMps = walker.speedMps;
    state.walkedM = walker.walkedM;
    state.camera = eyes.camera;
    state.zone = zoneAt(xM, zM)?.zone ?? null;
    state.auto = going !== null;
    state.goalId = goal?.machine.id ?? null;
    const spot = goal?.sides.at(0);
    state.goalM = guide ? routeLengthM(walker.at, guide, guideNext) : spot ? Math.hypot(spot.xM - xM, spot.zM - zM) : 0;
    state.goalBearingRad = goal ? wrapRad(headingOf(goal.machine.xM - xM, goal.machine.zM - zM) - eyes.viewRad) : 0;
  };

  /** A few steps back from where one stands to look at a machine, so the walk opens on it and not up against it. */
  const startBy = (owner: number): (PointXZ & { headingRad: number }) | null => {
    const machine = machines[owner];
    const spot = sidesOf(owner).at(0);
    if (!machine || !spot) return null;
    const awayM = Math.hypot(spot.xM - machine.xM, spot.zM - machine.zM);
    let at: PointXZ = spot;
    for (const backM of awayM > 0 ? STEPS_BACK_M : []) {
      const xM = spot.xM + ((spot.xM - machine.xM) / awayM) * backM;
      const zM = spot.zM + ((spot.zM - machine.zM) / awayM) * backM;
      if (!canReach(xM, zM) || !grid.clearWalk(spot.xM, spot.zM, xM, zM)) continue;
      at = { xM, zM };
      break;
    }
    return { xM: at.xM, zM: at.zM, headingRad: headingOf(machine.xM - at.xM, machine.zM - at.zM) };
  };

  const applyTheme = (): void => {
    shell.applyTheme();
    guides.applyTheme();
  };
  applyTheme();

  const mode: WalkMode = {
    begin(by) {
      if (state.on) return;
      scene.add(shell.object, inspector.object, guides.object);
      for (const item of equipment) item.atEyeLevel?.(true);
      readPlant();
      goal = null;
      guide = null;
      arrivedAt = null;
      inspecting = null;
      faceOwner = null;
      stop();
      guides.showGoal(null);
      releaseWalkInput(input);
      const start = (by === undefined ? null : startBy(ownerOfId(by))) ?? left ?? START;
      const free = grid.nearestFit(start.xM, start.zM, 6, canReach) ?? start; // a pallet may stand there by now
      walker.place(free.xM, free.zM, start.headingRad);
      if (eyes.camera !== 'follow') eyes.show('follow', true);
      eyes.begin(start.headingRad, reducedMotion.matches);
      state.halls = halls;
      state.machineId = null;
      state.heldUp = false;
      writeState();
      state.on = true;
    },
    end() {
      if (!state.on) return;
      stop();
      releaseWalkInput(input);
      left = { ...walker.at, headingRad: walker.headingRad };
      state.on = false;
      state.auto = false;
      state.machineId = null;
      state.goalId = null;
      for (const item of equipment) {
        item.atEyeLevel?.(false);
        item.openFor?.([]);
      }
      for (const object of [shell.object, inspector.object, guides.object]) object.removeFromParent();
    },
    handle(event) {
      if (!state.on) return;
      if (event.type === 'walkCamera') eyes.show(event.camera, reducedMotion.matches);
      else if (event.type === 'walkGoal') setGoal(event.machine, event.go);
      else if (event.type === 'inspect') {
        const owner = event.machine === null ? 0 : ownerOfId(event.machine);
        inspecting = machines[owner] ? { owner, sample: event.sample } : null;
        stepBackS = inspecting ? STEP_BACK_S : 0;
        faceOwner = null;
        if (inspecting) stop();
      }
    },
    update(dtS) {
      if (!state.on) return;
      sinceMovingS += dtS;
      sinceModelsS += dtS;
      sinceGuideS += dtS;
      if (sinceModelsS >= MODELS_EVERY_S) {
        sinceModelsS = 0;
        if (modelCount() !== models) {
          readPlant();
          if (goal) goal.sides = sidesOf(goal.owner);
        }
      }
      if (sinceMovingS >= MOVING_EVERY_S) {
        sinceMovingS = 0;
        cells.readMoving();
      }

      // The viewer turns the view, and the inspector goes by it.
      eyes.turn(input.lookYawRad + input.turnFrac * TURN_RAD_PER_S * dtS, input.lookPitchRad, input.zoomSteps);
      input.lookYawRad = input.lookPitchRad = input.zoomSteps = 0;
      const first = eyes.camera === 'first';
      const pushFrac = Math.min(1, Math.hypot(input.rightFrac, input.forwardFrac));
      const led = pushFrac > STICK_DEAD;
      const pushRad = Math.atan2(input.rightFrac, input.forwardFrac);
      let wantedMps = led ? pushFrac * (input.run ? RUN_MPS : WALK_MPS) : 0;
      let wantedRad = eyes.viewRad + pushRad;
      if (led) {
        if (going) stop();
        faceOwner = null;
        state.heldUp = false;
      }
      const ownWay = going !== null;
      const faceRad = machineFaceRad() ?? (first || input.turnFrac !== 0 ? eyes.viewRad : null);
      stepBackS -= dtS;
      const stepsBack = !led && inspecting !== null && stepBackS > 0 && faceM < ARM_ROOM_M;
      if (stepsBack) {
        wantedMps = STEP_BACK_MPS;
        wantedRad = headingOf(walker.at.xM - faceXM, walker.at.zM - faceZM);
      }
      const ended = walker.update(dtS, Math.sin(wantedRad) * wantedMps, -Math.cos(wantedRad) * wantedMps, faceRad, stepsBack || (first && !ownWay));
      if (ended && going) {
        const { ends, owner, triesLeft } = going;
        const another = ended === 'stuck' && triesLeft > 1 ? routeTo(ends) : null;
        if (another) {
          going.triesLeft = triesLeft - 1;
          walker.follow(another);
        } else {
          stop();
          state.heldUp = ended === 'stuck';
          if (ended === 'arrived' && owner !== null) {
            faceOwner = owner;
            arrivedAt = machines[owner];
          }
        }
      }

      // The machine they mean, and the way to the next one.
      nearOwner = 0;
      nearCost = Infinity;
      facingRad = first ? eyes.viewRad : walker.headingRad;
      grid.ownersNear(walker.at.xM, walker.at.zM, KEEP_WITHIN_M, consider);
      const near = machines[nearOwner] ?? null;
      state.machineId = near?.id ?? null;
      if (sinceGuideS >= GUIDE_EVERY_S) {
        sinceGuideS = 0;
        refreshGuide();
      }

      // The inspector: the feet by how far they went, the head to what they look at.
      const goesMps = walker.speedMps;
      const backward = stepsBack || (first && led && Math.cos(wantedRad - walker.headingRad) < -0.2);
      let lookYawRad = wrapRad(eyes.viewRad - walker.headingRad);
      if (!first) {
        if (near && goesMps < 0.3) lookYawRad = wrapRad(headingOf(nearXM - walker.at.xM, nearZM - walker.at.zM) - walker.headingRad);
        if (Math.abs(lookYawRad) > 1.9) lookYawRad = 0; // the viewer looks at their face, or at something behind them
      }
      inspector.update(dtS, {
        xM: walker.at.xM,
        zM: walker.at.zM,
        headingRad: walker.headingRad,
        speedMps: backward ? -goesMps : goesMps,
        lookYawRad: Math.min(LOOK_LIMIT_RAD, Math.max(-LOOK_LIMIT_RAD, lookYawRad)),
        lookPitchRad: first ? eyes.pitchRad : 0,
        hands: inspecting ? (inspecting.sample ? 'sample' : 'tablet') : 'rest',
        sample: inspecting?.sample ?? null,
      });

      // The view swings round behind them, unless they are to walk toward it: then it would never come to rest.
      let swingPerS = 0;
      if (led) {
        if (!first && Math.abs(pushRad) < 2) swingPerS = SWING_LED_PER_S * Math.abs(Math.sin(walker.headingRad - eyes.viewRad));
      } else if (ownWay) swingPerS = SWING_AUTO_PER_S;
      else if (inspecting || faceOwner !== null) swingPerS = SWING_INSPECT_PER_S;
      eyes.update(dtS, { at: walker.at, headingRad: walker.headingRad, eyeM: inspector.eyeM(eyeM), swingPerS, inspecting: inspecting !== null }, reducedMotion.matches);
      inspector.object.visible = !eyes.tooClose;
      onFoot[0].xM = walker.at.xM;
      onFoot[0].zM = walker.at.zM;
      onFoot[1].xM = camera.position.x;
      onFoot[1].zM = camera.position.z;
      for (const item of equipment) item.openFor?.(onFoot);

      guides.showRoute(walker.at, guide && near?.id !== goal?.machine.id ? guide : null, guideNext);
      guides.update(dtS, walker.at, reducedMotion.matches);

      writeState();
      if (arrivedAt) {
        const machine = arrivedAt.id;
        arrivedAt = null;
        bus.emit({ type: 'walkArrived', machine });
      }
    },
    click(ndc) {
      if (!state.on) return;
      raycaster.setFromCamera(ndc, camera);
      raycaster.near = 0;
      const floorHit = raycaster.ray.intersectPlane(floorPlane, floorPoint);
      raycaster.far = floorHit ? raycaster.ray.origin.distanceTo(floorHit) : 80;
      let hitOwner = 0;
      let hitM = Infinity;
      equipment.forEach((item, i) => {
        if (!machines[i + 1]) return;
        for (const hit of raycaster.intersectObject(item.object, true)) {
          if (hit.distance >= hitM || !(hit.object instanceof THREE.Mesh) || !shown(hit.object)) continue;
          hitM = hit.distance;
          hitOwner = i + 1;
          break;
        }
      });
      const machine = machines[hitOwner];
      // Everyone who follows the walk's goal hears of it over the bus, this mode included.
      if (machine) bus.emit({ type: 'walkGoal', machine: machine.id, go: true });
      else if (floorHit) {
        const there = [{ xM: floorHit.x, zM: floorHit.z }];
        goTo(there, null, routeTo(there));
      }
    },
    applyTheme,
    place(xM, zM, headingRad) {
      const at = grid.nearestFit(xM, zM, 4, canReach);
      if (!state.on || !at) return;
      stop();
      walker.place(at.xM, at.zM, headingRad);
      eyes.begin(headingRad, true);
      findGuide();
    },
    debugState() {
      const { phase, sample } = inspector.debugState();
      return { phase, sample, cameraM: Math.hypot(camera.position.x - walker.at.xM, camera.position.z - walker.at.zM) };
    },
    dispose() {
      mode.end();
      shell.dispose();
      inspector.dispose();
      guides.dispose();
    },
  };
  return mode;
}

/** The raycaster looks at hidden meshes too. */
function shown(object: THREE.Object3D): boolean {
  for (let node: THREE.Object3D | null = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}

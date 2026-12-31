import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { msToS, type GuideId, type GuideLink, type Snapshot, type StageId, type ViewBus, type WalkLink, type World } from '../contracts';
import { tr, watchLang } from '../i18n';
import { createCameraFlight } from './cameraFlight';
import { debugRequested, installDebugHook, type DebugHook } from './debugHook';
import { uhtModeOf } from './equipment/liquid/visuals';
import { createEquipmentHost } from './equipmentHost';
import { createEquipmentLabels } from './equipmentLabels';
import { createPictureFade } from './fade';
import { createFloorGrid } from './floorGrid';
import type { GuideMode } from './guide/guideMode';
import { createFloorMirror } from './hall/floorMirror';
import { createGroundShade } from './hall/groundShade';
import './labels.css';
import { FLOOR, FLOOR_TOP_M, OVERVIEW, PLANT_BOUNDS, overviewDistanceM, type RectM } from './layout';
import { createPlantLight } from './light';
import { motionDtS } from './motion';
import { createPicker, type PickTarget } from './picking';
import { createPipes } from './pipes';
import { readSceneColor, setDaylight, watchTheme } from './theme';
import type { WalkMode } from './walk/walkMode';
import { createZones } from './zones';

const FOV_DEG = 40;
const NEAR_M = 0.5;
const FAR_M = 700;
/** Sharper than 2× costs fill rate for little gain (plan 07: 60 fps on a mid-range laptop). */
const MAX_PIXEL_RATIO = 2;
/** About 79°: the orbit stops short of the horizon, so the camera stays above the floor. */
const MAX_POLAR_RAD = 1.38;
const MIN_DISTANCE_M = 5;
const MAX_DISTANCE_M = 390;
/** Used only when the host has no height of its own yet, so the view still shows. */
const FALLBACK_ASPECT = 16 / 9;
/**
 * Machine labels refresh their values and lamps at the HUD's rate (plan 07: 4 times a second), on real
 * time as main.ts counts the HUD's, so they keep up with the rail however slow the frames come.
 */
const LABEL_REFRESH_S = 0.25;

/**
 * During the guided tour the camera drifts round each stop once it has landed (OrbitControls' autoRotate,
 * in its units of 2π/60 rad/s): 0.25 is 1.5° a second, about 25° over the tour's 18 s at a stop.
 */
const TOUR_ORBIT_SPEED = 0.25;

/** On the QA walk (phase 33) the camera stands a few steps from the machines, and nothing lies further off than the hall. */
const WALK_NEAR_M = 0.1;
const WALK_FAR_M = 260;
/** Beside the guide (phase 35) the camera stands nearer and lower than the orbit lets the viewer take it from afar. */
const GUIDE_MIN_DISTANCE_M = 1.5;
const GUIDE_MAX_POLAR_RAD = 1.62;
/** Back from the walk's wider lens to the overview's, during the flight home. */
const LENS_PER_S = 4;
/** The models of the machines have all come when none has come for this long. */
const MODELS_SETTLE_S = 0.6;
/** Where the orbit controls look as the walk hands the camera back: a few steps ahead of it. */
const HAND_BACK_M = 6;

/**
 * The 3D view: renderer, camera, orbit controls, one shadow-casting light, the floor and zones, the
 * equipment modules with their labels and lamps, the pipes, picking and the camera's fly-to.
 * Both a rail click and a 3D click arrive here as selectStage on the bus; the camera flies to that stage.
 * An overview event (the rail's "Whole plant") flies it back to the whole plant.
 */
export interface WorldOptions {
  /** Load the hero models in place of their grey boxes (the app's default since phase 5; off with ?greybox). */
  heroModels?: boolean;
  /** What the QA walk shares with the HUD (phase 33); without it there is no walk. */
  walk?: WalkLink;
  /** What the tour guide shares with it (phase 35); without it the tours have no guide. */
  guide?: GuideLink;
}

export function createWorld(host: HTMLElement, bus: ViewBus, options: WorldOptions = {}): World {
  // Make the WebGL 2 context here rather than in WebGLRenderer, which logs an error and throws
  // when it can't (three.js needs WebGL 2 since r163). Without it the rest of the app still runs.
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { antialias: true, alpha: false });
  if (!context) return createNoWebGlWorld(host, options.guide);
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true });
  } catch {
    return createNoWebGlWorld(host, options.guide);
  }
  renderer.setPixelRatio(pixelRatio());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // Block, so no inline gap appears under it; zero height until measured, so a host that takes its
  // height from its content doesn't measure the canvas's default 150 px.
  canvas.style.display = 'block';
  canvas.style.height = '0px';
  host.append(canvas);

  // Labels live in their own scene graph, so the label renderer walks a few dozen labels per frame,
  // not every mesh in the plant. Their positions are world positions.
  const labelRenderer = new CSS2DRenderer();
  labelRenderer.domElement.className = 'scene-labels';
  host.append(labelRenderer.domElement);
  const labelScene = new THREE.Scene();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV_DEG, FALLBACK_ASPECT, NEAR_M, FAR_M);
  const overviewTarget = new THREE.Vector3(...OVERVIEW.targetM);
  const overviewDirection = new THREE.Vector3(...OVERVIEW.direction).normalize();

  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  // Pan along the floor, so the target keeps its height and the polar limit keeps the camera above the floor.
  controls.screenSpacePanning = false;
  controls.maxPolarAngle = MAX_POLAR_RAD;
  controls.minDistance = MIN_DISTANCE_M;
  controls.maxDistance = MAX_DISTANCE_M;
  // Keep the target over the plant, so a long pan can't lose it; every stage focus lies within this radius.
  const plant = centreOf(PLANT_BOUNDS);
  controls.cursor.set(plant.xM, 0, plant.zM);
  controls.maxTargetRadius = Math.max(PLANT_BOUNDS.xMaxM - PLANT_BOUNDS.xMinM, PLANT_BOUNDS.zMaxM - PLANT_BOUNDS.zMinM) / 2;
  // Like the preview, the overview refits the window until the viewer takes the camera or picks a stage.
  let cameraTaken = false;

  const floorMaterial = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FLOOR.xMaxM - FLOOR.xMinM, FLOOR.zMaxM - FLOOR.zMinM), floorMaterial);
  const floorCentre = centreOf(FLOOR);
  floor.name = 'floor';
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(floorCentre.xM, 0, floorCentre.zM);
  floor.receiveShadow = true;
  scene.add(floor);
  // The dark theme's grid on the floor and the zone slabs, and the floor's margin fading into the room: in their shaders.
  const floorGrid = createFloorGrid();
  floorGrid.add(floorMaterial, { fadeEdges: true });
  const light = createPlantLight(scene, renderer, floorGrid);

  const zones = createZones(scene, labelScene, floorGrid);
  // A floor that mirrors the hall, for whoever stands in it.
  const floorMirror = createFloorMirror(FLOOR_TOP_M, [floor, ...zones.objects]);
  let inHall = false;
  // The shade under the machines is drawn once their models are in: when none has come for a while.
  const groundShade = createGroundShade(PLANT_BOUNDS);
  let modelsSeen = 0;
  let modelsShaded = -1;
  let settledS = 0;
  const shadeGround = (dtS: number): void => {
    const { modelsLoaded } = equipmentHost;
    settledS = modelsLoaded === modelsSeen ? settledS + dtS : 0;
    modelsSeen = modelsLoaded;
    if (modelsShaded === modelsLoaded || settledS < MODELS_SETTLE_S) return;
    modelsShaded = modelsLoaded;
    groundShade.draw(renderer, scene);
    floorGrid.setGround(groundShade, 1);
  };
  const equipmentHost = createEquipmentHost(scene, undefined, { heroModels: options.heroModels, mirrors: true });
  const pipes = createPipes(scene, equipmentHost.materials.steel);
  const labels = createEquipmentLabels(equipmentHost.equipment, labelScene);
  const flight = createCameraFlight(scene, camera, controls, host);

  // The guided tour (src/ui/tour.ts) drives the stops through selectStage; between flies the camera drifts.
  let touring = false;
  /** The QA walk has the camera, or will have it once its code has loaded. */
  let walkWanted = false;
  /** Who leads the tour, if it is a guided one (phase 35). */
  let guideWanted: GuideId | null = null;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  controls.autoRotateSpeed = TOUR_ORBIT_SPEED;

  const takeCamera = (): void => {
    if (walkWanted) return; // the inspector's camera is the walk's
    cameraTaken = true;
    flight.cancel();
    // The viewer took the camera: the tour ends where it is. Beside the guide they may look round meanwhile: the
    // camera is theirs until the tour goes on to the next stage.
    if (guideWanted) guide?.letGo();
    else if (touring) bus.emit({ type: 'tour', on: false });
  };
  const pickTargets: PickTarget[] = [
    ...equipmentHost.equipment.map((item) => ({ object: item.object, stage: item.stage, batchAt: item.batchAt?.bind(item) })),
    ...pipes.pickTargets,
  ];
  const picker = createPicker({
    canvas,
    camera,
    targets: pickTargets,
    takeClick(ndc) {
      if (!walkWanted) return false;
      walk?.click(ndc);
      return true;
    },
    onPick: (stage, batchId) => {
      bus.emit({ type: 'selectStage', stage });
      // A block in quarantine picks its batch too: the panel lists the batch's pallets (contracts v3).
      if (batchId !== null) bus.emit({ type: 'selectBatch', batchId });
    },
    onTakeCamera: takeCamera,
  });

  /** What comes next fades in over the picture that stands now (phase 37, D54). */
  const pictureFade = createPictureFade(canvas);
  const fadePicture = (): void => pictureFade.from(() => renderer.render(scene, camera));

  // The tour guide (phase 35, D46): Vina and Dara, their places and their camera load when a guided tour first starts.
  let guide: GuideMode | null = null;
  /** The stage that the camera was last sent to; null for the whole plant, and for the walk. */
  let sentTo: StageId | null = null;
  /** The guide leaves with the camera still beside them: it goes back to the stage, unless it has been sent somewhere else since. */
  const onGuideLeft = (stage: StageId): void => {
    if (sentTo === stage) flight.flyTo(stage);
  };
  const startGuide = (link: GuideLink, who: GuideId): void => {
    guideWanted = who;
    if (guide) {
      setDay(true);
      guide.begin(who);
      return;
    }
    import('./guide/guideMode').then(
      ({ createGuideMode }) => {
        if (disposed) return;
        guide ??= createGuideMode({ scene, camera, controls, equipment: equipmentHost.equipment, link, onCut: fadePicture, onLeft: onGuideLeft });
        if (!guideWanted) return;
        setDay(true);
        guide.begin(guideWanted);
      },
      // The page has lost its server: the tour goes on by its wide views, and the HUD speaks all the same.
      (error: unknown) => console.error('The tour guide could not load:', error),
    );
  };
  const endGuide = (): void => {
    guideWanted = null;
    setDay(false);
    guide?.end();
  };
  /** Beside the guide the orbit's limits give way; afterwards they come back as far as the camera has gone out again. */
  const setOrbitLimits = (): void => {
    if (!guideWanted && controls.minDistance === MIN_DISTANCE_M && controls.maxPolarAngle === MAX_POLAR_RAD) return;
    const distanceM = camera.position.distanceTo(controls.target);
    const polarRad = Math.acos(THREE.MathUtils.clamp((camera.position.y - controls.target.y) / Math.max(distanceM, 1e-6), -1, 1));
    controls.minDistance = Math.min(distanceM, guideWanted ? GUIDE_MIN_DISTANCE_M : MIN_DISTANCE_M);
    controls.maxPolarAngle = Math.max(polarRad, guideWanted ? GUIDE_MAX_POLAR_RAD : MAX_POLAR_RAD);
  };

  // The QA walk (phase 33, D39): the inspector, the building and their walking load when the viewer first asks for them.
  let walk: WalkMode | null = null;
  let disposed = false;
  let walkBy: string | undefined;
  const beginWalk = (): void => {
    if (!walk || !walkWanted) return;
    flight.release();
    sentTo = null;
    labels.select(null);
    cameraTaken = true;
    controls.enabled = false;
    setClip(WALK_NEAR_M, WALK_FAR_M);
    walk.begin(walkBy);
    light.dim(true, Infinity);
  };
  const startWalk = (link: WalkLink): void => {
    if (walkWanted) return;
    walkWanted = true;
    if (walk) {
      beginWalk();
      return;
    }
    import('./walk/walkMode').then(
      ({ createWalkMode }) => {
        if (disposed) return;
        walk ??= createWalkMode({ scene, camera, equipment: equipmentHost.equipment, fixtures: scene.children.filter(({ name }) => name.startsWith('pipe')), bus, link });
        beginWalk();
      },
      (error: unknown) => {
        // The page has lost its server: the plant goes on without the walk, and the HUD hears that it is over.
        console.error('The QA walk could not load:', error);
        walkWanted = false;
        if (!disposed) bus.emit({ type: 'walk', on: false });
      },
    );
  };
  const endWalk = (): void => {
    if (!walkWanted) return;
    walkWanted = false;
    if (!options.walk?.state.on) return;
    walk?.end();
    setClip(NEAR_M, FAR_M);
    controls.enabled = true;
    controls.target.copy(camera.position).addScaledVector(camera.getWorldDirection(ahead), HAND_BACK_M);
    light.dim(false, Infinity);
  };
  const ahead = new THREE.Vector3();
  const setClip = (nearM: number, farM: number): void => {
    camera.near = nearM;
    camera.far = farM;
    camera.updateProjectionMatrix();
  };
  // The scene reacts to every selection, its own clicks included: the rail and the view stay in step.
  const stopListening = bus.on((event) => {
    if (event.type === 'walk') {
      if (event.on && options.walk) {
        walkBy = event.by;
        startWalk(options.walk);
      } else endWalk();
      return;
    }
    if (event.type === 'overview' || (event.type === 'tour' && event.on)) endWalk();
    if (walkWanted) {
      walk?.handle(event);
      // A stage picked on the walk is where the HUD sends the inspector next; no camera flies there.
      if (event.type === 'selectStage') return;
    }
    if (event.type === 'selectStage') {
      cameraTaken = true;
      sentTo = event.stage;
      labels.select(event.stage);
      flight.flyTo(event.stage);
    } else if (event.type === 'overview') {
      labels.select(null);
      for (const item of equipmentHost.equipment) item.selectBatch?.(null);
      sentTo = null;
      flight.flyHome(overviewPosition(), overviewTarget);
      // As in the preview, the overview refits the window again until the viewer takes the camera.
      cameraTaken = false;
    } else if (event.type === 'selectBatch') {
      for (const item of equipmentHost.equipment) item.selectBatch?.(event.batchId);
    } else if (event.type === 'tour') {
      touring = event.on;
      if (event.on && event.guide && options.guide) startGuide(options.guide, event.guide);
      else endGuide();
    }
  });

  const applyTheme = (): void => {
    light.applyTheme();
    floorMaterial.color.set(readSceneColor('--floor'));
    floorGrid.applyTheme();
    zones.applyTheme();
    equipmentHost.applyTheme();
    pipes.applyTheme();
    flight.applyTheme();
    walk?.applyTheme();
    guide?.applyTheme();
  };
  /** A tour with a guide is by day in both themes (phase 37, D52): the 3D view takes the light theme's colours for as long. */
  let day = false;
  const setDay = (on: boolean): void => {
    if (day === on) return;
    fadePicture();
    day = on;
    setDaylight(on);
    applyTheme();
  };
  applyTheme();
  const stopWatchingTheme = watchTheme(applyTheme);

  const overviewPosition = (): THREE.Vector3 => {
    // By the overview's own lens, which the camera is still on its way back to after a walk.
    const viewHalfWidthPerM = Math.tan(THREE.MathUtils.degToRad(FOV_DEG) / 2) * camera.aspect;
    return overviewTarget.clone().addScaledVector(overviewDirection, overviewDistanceM(viewHalfWidthPerM));
  };
  const frameOverview = (): void => {
    camera.position.copy(overviewPosition());
    controls.target.copy(overviewTarget);
    controls.update();
  };
  frameOverview();

  const render = (): void => {
    floorGrid.setMirror(floorMirror, inHall && floorMirror.draw(renderer, scene, camera) ? 1 : 0);
    renderer.render(scene, camera);
    labelRenderer.render(labelScene, camera);
  };

  const resize = (widthPx: number, contentHeightPx: number): void => {
    if (widthPx <= 0) return;
    const heightPx = contentHeightPx > 0 ? contentHeightPx : Math.round(widthPx / FALLBACK_ASPECT);
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(widthPx, heightPx);
    labelRenderer.setSize(widthPx, heightPx);
    camera.aspect = widthPx / heightPx;
    camera.updateProjectionMatrix();
    if (!cameraTaken) {
      flight.cancel(); // a fly home aimed at the old window shape: jump to the new fit instead
      frameOverview();
    }
    render(); // resizing clears the canvas; draw now rather than show a blank frame
  };
  // The host's last content size, kept for a change of pixel ratio alone (below).
  let hostWidthPx = 0;
  let hostHeightPx = 0;
  // The content box, not clientHeight, so padding on the host can't feed back into the canvas size.
  const resizeObserver = new ResizeObserver(([entry]) => {
    if (!entry) return;
    hostWidthPx = entry.contentRect.width;
    hostHeightPx = entry.contentRect.height;
    resize(hostWidthPx, hostHeightPx);
  });
  resizeObserver.observe(host);

  // Moving the window to a screen with another pixel ratio changes devicePixelRatio but not the CSS
  // size, so the observer stays quiet. A resolution query matches one ratio only: re-arm it on each change.
  let ratioQuery: MediaQueryList | null = null;
  const onRatioChange = (): void => {
    resize(hostWidthPx, hostHeightPx);
    watchRatio();
  };
  const watchRatio = (): void => {
    ratioQuery?.removeEventListener('change', onRatioChange);
    ratioQuery = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    ratioQuery.addEventListener('change', onRatioChange);
  };
  watchRatio();

  const debug: DebugHook | null = debugRequested()
    ? installDebugHook({
        stageScreenPoint: (stage) => picker.stageScreenPoint(stage),
        batchScreenPoint(batchId) {
          for (const item of equipmentHost.equipment) {
            const pointM = item.batchPointM?.(batchId);
            if (pointM) return picker.batchScreenPoint(pointM, batchId);
          }
          return null;
        },
        focusStage: () => flight.focusStage,
        cameraTargetM: () => controls.target.toArray(),
        cameraPositionM: () => camera.position.toArray(),
        info: () => renderer.info.render,
        equipmentIds: () => equipmentHost.equipment.map((item) => item.id),
        equipmentState: (id) => {
          const item = equipmentHost.equipment.find((one) => one.id === id);
          const state = item?.debugState?.() ?? null;
          // A hero machine also says once its model has swapped in (heroes.ts names it `<root>-hero`).
          return item?.object.getObjectByName(`${item.object.name}-hero`) ? { ...state, hero: true } : state;
        },
        pipeState: () => pipes.state(),
        walk: () => (walk && options.walk?.state.on ? { state: options.walk.state, detail: walk.debugState() } : null),
        placeInspector: (xM, zM, headingRad) => walk?.place(xM, zM, headingRad),
        guide: () => guide?.debugState() ?? null,
      })
    : null;

  let lastUpdateMs = performance.now();
  let sinceLabelsS = LABEL_REFRESH_S;
  return {
    update(snapshot, realDtS) {
      picker.update();
      const walking = options.walk?.state.on ? options.walk.state : null;
      if (!walking) {
        flight.update(realDtS, Boolean(guide?.near)); // before the controls, which then apply their limits and damping
        const guided = guide?.update(realDtS, flight.flying) ?? false;
        controls.autoRotate = touring && !guide?.near && !flight.flying && flight.focusStage !== null && !reducedMotion.matches;
        setOrbitLimits();
        if (!guided) controls.update(realDtS);
        if (!guided && camera.fov !== FOV_DEG) {
          const leftDeg = (camera.fov - FOV_DEG) * Math.exp(-LENS_PER_S * realDtS);
          camera.fov = Math.abs(leftDeg) < 0.05 || reducedMotion.matches ? FOV_DEG : FOV_DEG + leftDeg;
          camera.updateProjectionMatrix();
        }
      }
      equipmentHost.update(snapshot, realDtS);
      // Paused means the plant's time stands still: the milk stops flowing with it (motionDtS is 0).
      // While the UHT plant cleans (contracts v5), its pipes carry the step's fluid at the circulation.
      const cleaning = snapshot.liquid?.cleaning ?? null;
      // The yogurt line's divert (phase 17) lights its own route to the reprocess tank.
      const yogurtDiverting = (snapshot as Partial<Snapshot>).yogurt?.heat.mode === 'divert';
      pipes.update(snapshot.line, motionDtS(snapshot, realDtS), uhtModeOf(snapshot) === 'divert', cleaning && { fluid: cleaning.fluid, flowLph: cleaning.flowLph }, yogurtDiverting);
      // The labels count real time, not realDtS, which counts no frame as longer than maxFrameS: right for the
      // camera (a stall doesn't make it jump), but slow frames would leave the labels behind the rail.
      const nowMs = performance.now();
      sinceLabelsS += Math.max(0, msToS(nowMs - lastUpdateMs));
      lastUpdateMs = nowMs;
      if (sinceLabelsS >= LABEL_REFRESH_S) {
        sinceLabelsS = 0;
        labels.refresh(snapshot);
      }
      // Once the machines have moved: the inspector walks among them as they stand now, and the camera with them.
      if (walking) walk?.update(realDtS);
      // Beside the inspector or the guide the hall's lamps are up, and the shadows round them; else over the whole plant.
      const near = walking ?? guide?.near ?? null;
      shadeGround(realDtS);
      inHall = near !== null;
      if (near) floorMirror.time(realDtS);
      light.follow(near);
      if (!walking) light.dim(near !== null, realDtS);
      labels.updateDetail(camera.position, near);
      zones.updateLabels(near ? Infinity : camera.position.distanceTo(controls.target));
    },
    render() {
      render();
      debug?.frame(performance.now());
    },
    dispose() {
      disposed = true;
      setDaylight(false);
      debug?.dispose();
      stopListening();
      walk?.dispose();
      guide?.dispose();
      pictureFade.dispose();
      resizeObserver.disconnect();
      ratioQuery?.removeEventListener('change', onRatioChange);
      stopWatchingTheme();
      picker.dispose();
      labels.dispose();
      zones.dispose();
      flight.dispose();
      pipes.dispose();
      equipmentHost.dispose();
      controls.dispose();
      disposeScene(scene);
      light.dispose();
      floorMirror.dispose();
      groundShade.dispose();
      renderer.dispose();
      renderer.forceContextLoss(); // free the GPU context now, not at garbage collection (Vite hot reloads)
      canvas.remove();
      labelRenderer.domElement.remove();
    },
  };
}

function pixelRatio(): number {
  return Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
}

function centreOf(rect: RectM): { xM: number; zM: number } {
  return { xM: (rect.xMinM + rect.xMaxM) / 2, zM: (rect.zMinM + rect.zMaxM) / 2 };
}

function disposeScene(scene: THREE.Scene): void {
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();
      for (const material of [object.material].flat()) material.dispose();
    } else if (object instanceof THREE.Light) {
      object.dispose(); // a shadow-casting light owns its shadow map
    }
  });
}

/** Without WebGL 2: a short message in the view, and a world that does nothing. The tour guide speaks at once: nobody has to come. */
function createNoWebGlWorld(host: HTMLElement, guide: GuideLink | undefined): World {
  const message = document.createElement('p');
  message.className = 'webgl-missing';
  const shown = new AbortController();
  const say = (): void => {
    message.textContent = tr('The 3D view needs WebGL 2, which this browser does not support or has turned off. The rest of the simulation still runs.');
  };
  say();
  watchLang(say, shown.signal);
  message.style.cssText = 'margin:0;padding:24px;max-width:48ch;line-height:1.6'; // readable before any app CSS, Khmer too
  host.append(message);
  return {
    update() {
      if (guide) guide.state.thereAt = guide.cue.stop;
    },
    render() {},
    dispose() {
      shown.abort();
      message.remove();
    },
  };
}

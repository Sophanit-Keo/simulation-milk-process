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
import { createFloorGrid } from './floorGrid';
import type { GuideMode } from './guide/guideMode';
import './labels.css';
import { FLOOR, OVERVIEW, PLANT_BOUNDS, PLANT_HEIGHT_M, overviewDistanceM, type RectM } from './layout';
import { motionDtS } from './motion';
import { createPicker, type PickTarget } from './picking';
import { createPipes } from './pipes';
import { readSceneColor, sceneIsDark, watchTheme } from './theme';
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

/** The preview's sun: high and from the dock side, so shadows fall short and back toward the milk row. */
const SUN_DIRECTION = new THREE.Vector3(40, 80, 44).normalize();
const SUN_DISTANCE_M = 120;
const SHADOW_MAP_PX = 2048;
/** Soft shadow edge in shadow-map texels. three r186 dropped PCFSoftShadowMap; PCFShadowMap with a radius replaces it. */
const SHADOW_RADIUS = 3;
/**
 * The two lights by theme. Light: the preview's white daylight. Dark (phase 11, D21): a control room's lower, cooler
 * light, a blue-grey sky over a dark floor and a cooler, weaker sun, so the glowing lamps and the pipes' temperature
 * colours stand out from the steel. Same lights, same shadow: only their colours and strengths change.
 */
const LIGHTING = {
  light: { skyHex: 0xffffff, groundHex: 0x9aa7b2, skyIntensity: 1.3, sunHex: 0xffffff, sunIntensity: 1.9 },
  dark: { skyHex: 0xbcd0e6, groundHex: 0x1b252e, skyIntensity: 0.95, sunHex: 0xdbe7f4, sunIntensity: 1.6 },
} as const;
/**
 * On the QA walk (phase 33) and beside the guide (phase 35) the viewer stands in the hall and not over it: its lamps light
 * the machines' sides, and the floor throws their light back up at the roof, which the overview never shows.
 */
const WALK_LIGHTING = {
  light: { skyHex: 0xffffff, groundHex: 0xb4bfc8, skyIntensity: 1.35, sunHex: 0xffffff, sunIntensity: 1.8 },
  dark: { skyHex: 0xcfdeee, groundHex: 0x5d6d7c, skyIntensity: 1.45, sunHex: 0xe3ecf6, sunIntensity: 1.75 },
} as const;
/**
 * During the guided tour the camera drifts round each stop once it has landed (OrbitControls' autoRotate,
 * in its units of 2π/60 rad/s): 0.25 is 1.5° a second, about 25° over the tour's 18 s at a stop.
 */
const TOUR_ORBIT_SPEED = 0.25;

/** On the QA walk (phase 33) the camera stands a few steps from the machines, and nothing lies further off than the hall. */
const WALK_NEAR_M = 0.1;
const WALK_FAR_M = 260;
/**
 * The walk's shadows cover this far round the inspector in place of the whole plant, so a person's shadow has an edge;
 * the sun follows them in steps, as shadows would crawl along with it otherwise.
 */
const WALK_SHADOW_M = 30;
const WALK_SHADOW_STEP_M = 6;
/** Beside the guide (phase 35) the camera stands nearer and lower than the orbit lets the viewer take it from afar. */
const GUIDE_MIN_DISTANCE_M = 1.5;
const GUIDE_MAX_POLAR_RAD = 1.62;
/** The hall's lamps come up as the camera comes down to the guide, and go down again as it leaves. */
const LAMPS_PER_S = 2.2;
/** Back from the walk's wider lens to the overview's, during the flight home. */
const LENS_PER_S = 4;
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
  const background = new THREE.Color();
  scene.background = background;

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

  // Colours and strengths follow the theme (LIGHTING, in applyTheme below).
  const sky = new THREE.HemisphereLight();
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP_PX, SHADOW_MAP_PX);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = SHADOW_RADIUS;
  const plantRadiusM = Math.hypot(PLANT_BOUNDS.xMaxM - PLANT_BOUNDS.xMinM, PLANT_BOUNDS.zMaxM - PLANT_BOUNDS.zMinM, PLANT_HEIGHT_M) / 2 + PLANT_HEIGHT_M;
  aimSunAt(sun, plant.xM, plant.zM, plantRadiusM, plantRadiusM);
  scene.add(sky, sun, sun.target);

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

  const zones = createZones(scene, labelScene, floorGrid);
  const equipmentHost = createEquipmentHost(scene, undefined, { heroModels: options.heroModels });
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
      guide.begin(who);
      return;
    }
    import('./guide/guideMode').then(
      ({ createGuideMode }) => {
        if (disposed) return;
        guide ??= createGuideMode({ scene, camera, controls, equipment: equipmentHost.equipment, link, onLeft: onGuideLeft });
        if (guideWanted) guide.begin(guideWanted);
      },
      // The page has lost its server: the tour goes on by its wide views, and the HUD speaks all the same.
      (error: unknown) => console.error('The tour guide could not load:', error),
    );
  };
  const endGuide = (): void => {
    guideWanted = null;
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
  /** Where the shadows are now: null for the whole plant. */
  let sunXM: number | null = null;
  let sunZM = 0;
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
    applyLighting();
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
    lampsUp = 0;
    applyLighting();
  };
  const ahead = new THREE.Vector3();
  const setClip = (nearM: number, farM: number): void => {
    camera.near = nearM;
    camera.far = farM;
    camera.updateProjectionMatrix();
  };
  /** Every frame: the shadows stay round the inspector or the guide, and round the whole plant while the camera is with neither. */
  const followWithSun = (near: { xM: number; zM: number } | null): void => {
    if (!near) {
      if (sunXM === null) return;
      sunXM = null;
      aimSunAt(sun, plant.xM, plant.zM, plantRadiusM, plantRadiusM);
      return;
    }
    const { xM, zM } = near;
    const toXM = Math.round(xM / WALK_SHADOW_STEP_M) * WALK_SHADOW_STEP_M;
    const toZM = Math.round(zM / WALK_SHADOW_STEP_M) * WALK_SHADOW_STEP_M;
    if (toXM === sunXM && toZM === sunZM) return;
    sunXM = toXM;
    sunZM = toZM;
    aimSunAt(sun, toXM, toZM, WALK_SHADOW_M, 2 * WALK_SHADOW_M);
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

  /** How far the lamps of the hall are up: 0 over the plant, 1 in it. */
  let lampsUp = 0;
  const lampHue = new THREE.Color();
  const applyLighting = (): void => {
    if (options.walk?.state.on) lampsUp = 1;
    const theme = sceneIsDark() ? 'dark' : 'light';
    const [over, within] = [LIGHTING[theme], WALK_LIGHTING[theme]];
    sky.color.setHex(over.skyHex).lerp(lampHue.setHex(within.skyHex), lampsUp);
    sky.groundColor.setHex(over.groundHex).lerp(lampHue.setHex(within.groundHex), lampsUp);
    sky.intensity = THREE.MathUtils.lerp(over.skyIntensity, within.skyIntensity, lampsUp);
    sun.color.setHex(over.sunHex).lerp(lampHue.setHex(within.sunHex), lampsUp);
    sun.intensity = THREE.MathUtils.lerp(over.sunIntensity, within.sunIntensity, lampsUp);
  };
  /** Every frame but on the walk: the lamps on their way up or down. */
  const dimLamps = (toUp: number, dtS: number): void => {
    if (lampsUp === toUp) return;
    const leftUp = (lampsUp - toUp) * Math.exp(-LAMPS_PER_S * dtS);
    lampsUp = Math.abs(leftUp) < 0.01 || reducedMotion.matches ? toUp : toUp + leftUp;
    applyLighting();
  };
  const applyTheme = (): void => {
    applyLighting();
    background.set(readSceneColor('--scene-bg'));
    floorMaterial.color.set(readSceneColor('--floor'));
    floorGrid.applyTheme();
    zones.applyTheme();
    equipmentHost.applyTheme();
    pipes.applyTheme();
    flight.applyTheme();
    walk?.applyTheme();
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
      const near = walking ?? guide?.near ?? null;
      followWithSun(near);
      if (!walking) dimLamps(near ? 1 : 0, realDtS);
      labels.updateDetail(camera.position, near);
      zones.updateLabels(near ? Infinity : camera.position.distanceTo(controls.target));
    },
    render() {
      render();
      debug?.frame(performance.now());
    },
    dispose() {
      disposed = true;
      debug?.dispose();
      stopListening();
      walk?.dispose();
      guide?.dispose();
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

/**
 * Points the one shadow-casting light (plan 07) at a point on the floor and fits its shadow camera round it: `radiusM` to
 * every side, `depthM` along the light. For the whole plant that is a sphere holding every zone up to the tallest
 * machine, plus room for that machine's shadow; on the QA walk, the inspector's surroundings.
 */
function aimSunAt(sun: THREE.DirectionalLight, xM: number, zM: number, radiusM: number, depthM: number): void {
  sun.target.position.set(xM, 0, zM);
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIRECTION, SUN_DISTANCE_M);
  const shadowCamera = sun.shadow.camera;
  shadowCamera.left = -radiusM;
  shadowCamera.right = radiusM;
  shadowCamera.top = radiusM;
  shadowCamera.bottom = -radiusM;
  shadowCamera.near = SUN_DISTANCE_M - depthM;
  shadowCamera.far = SUN_DISTANCE_M + depthM;
  shadowCamera.updateProjectionMatrix();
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

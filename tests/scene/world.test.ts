import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGuideLink, createViewBus, msToS, type Snapshot, type StageId, type ViewBus, type World } from '../../src/contracts';
import { MAX_MOTION_RATE } from '../../src/scene/motion';
import { createWorld } from '../../src/scene/world';
import { createSim } from '../../src/sim';
import { plantConfig } from '../helpers/plantConfig';
import { stubMatchMedia } from './browserStubs';

// world.ts's update (plan 07, "Every frame"): the camera's flight and the orbit controls step by main.ts's
// frame time, which counts no frame as longer than plant.json's maxFrameS, while the machine labels refresh
// their values and lamps 4 times a second of real time, as the HUD does. Without WebGL or a DOM: the
// renderers and the parts world.ts puts together are stubbed, and its frames are driven by hand.

const mocks = vi.hoisted(() => ({
  flight: { update: vi.fn(), flyTo: vi.fn(), flyHome: vi.fn(), cancel: vi.fn(), applyTheme: vi.fn(), dispose: vi.fn(), focusStage: null },
  controlsUpdate: vi.fn(),
  labels: { refresh: vi.fn(), updateDetail: vi.fn(), select: vi.fn(), dispose: vi.fn() },
  pipesUpdate: vi.fn(),
  /** What the 3D view does when a tour is over and the camera had been with the guide. */
  onGuideLeft: null as ((stage: StageId) => void) | null,
}));

vi.mock('three', async (importOriginal) => {
  const three = await importOriginal<typeof import('three')>();
  class FakeRenderer {
    shadowMap = { enabled: false, type: three.PCFShadowMap };
    outputColorSpace = '';
    info = { render: { calls: 0, triangles: 0 } };
    setPixelRatio(): void {}
    setSize(): void {}
    render(): void {}
    dispose(): void {}
    forceContextLoss(): void {}
  }
  return { ...three, WebGLRenderer: FakeRenderer };
});
vi.mock('three/addons/controls/OrbitControls.js', async () => {
  const { Vector3 } = await import('three');
  return {
    OrbitControls: class {
      target = new Vector3();
      cursor = new Vector3();
      update = mocks.controlsUpdate;
      dispose(): void {}
    },
  };
});
vi.mock('three/addons/renderers/CSS2DRenderer.js', () => ({
  CSS2DRenderer: class {
    domElement = { className: '', remove(): void {} };
    setSize(): void {}
    render(): void {}
  },
}));
vi.mock('../../src/scene/cameraFlight', () => ({ createCameraFlight: () => mocks.flight }));
vi.mock('../../src/scene/equipmentLabels', () => ({ createEquipmentLabels: () => mocks.labels }));
vi.mock('../../src/scene/equipmentHost', () => ({
  createEquipmentHost: () => ({ equipment: [], materials: { steel: {} }, update() {}, applyTheme() {}, dispose() {} }),
}));
vi.mock('../../src/scene/pipes', () => ({
  createPipes: () => ({ pickTargets: [], update: mocks.pipesUpdate, state: () => ({}), applyTheme() {}, dispose() {} }),
}));
vi.mock('../../src/scene/zones', () => ({ createZones: () => ({ updateLabels() {}, applyTheme() {}, dispose() {} }) }));
vi.mock('../../src/scene/picking', () => ({ createPicker: () => ({ update() {}, dispose() {}, stageScreenPoint: () => null, batchScreenPoint: () => null }) }));
vi.mock('../../src/scene/theme', () => ({
  readSceneColor: () => '#ffffff',
  readSceneRgba: () => 1,
  sceneIsDark: () => false,
  watchTheme: () => () => {},
}));
vi.mock('../../src/scene/guide/guideMode', () => ({
  createGuideMode: ({ onLeft }: { onLeft(stage: StageId): void }) => {
    mocks.onGuideLeft = onLeft;
    return { near: null, begin() {}, end() {}, letGo() {}, update: () => false, debugState: () => ({}), dispose() {} };
  },
}));
vi.mock('../../src/scene/debugHook', () => ({ debugRequested: () => false, installDebugHook: vi.fn() }));

const MAX_FRAME_S = plantConfig.clock.maxFrameS;
const snapshot = createSim(plantConfig).snapshot();

let nowMs = 1_000;
let world: World;

beforeEach(() => {
  nowMs = 1_000;
  vi.clearAllMocks();
  stubMatchMedia();
  vi.stubGlobal('window', { devicePixelRatio: 1 });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({}), style: {}, remove() {} }) });
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      disconnect(): void {}
    },
  );
  vi.spyOn(performance, 'now').mockImplementation(() => nowMs);
  // #viewport: the canvas and the label layer go in it.
  world = createWorld({ append() {}, dataset: {} } as unknown as HTMLElement, createViewBus());
  mocks.controlsUpdate.mockClear(); // the overview's fit at the start
});

afterEach(() => {
  world.dispose();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** Runs `count` frames, `frameMs` apart, each stepped as main.ts steps it: by at most maxFrameS. */
function runFrames(count: number, frameMs: number): void {
  for (let i = 0; i < count; i++) {
    nowMs += frameMs;
    world.update(snapshot, Math.min(msToS(frameMs), MAX_FRAME_S));
  }
}

describe('the 3D view’s update', () => {
  it('at 60 fps, refreshes the machine labels 4 times a second', () => {
    runFrames(60, 1_000 / 60);
    // The first update refreshes them at once, then every quarter of a second.
    expect(mocks.labels.refresh.mock.calls.length).toBeGreaterThanOrEqual(4);
    expect(mocks.labels.refresh.mock.calls.length).toBeLessThanOrEqual(5);
    expect(mocks.labels.refresh).toHaveBeenCalledWith(snapshot);
  });

  it('with slow frames, steps the camera by at most maxFrameS but refreshes the labels on real time', () => {
    // About 3 frames a second, as software GL on a busy machine gives: every frame is over a refresh interval.
    runFrames(9, 300);
    // The second argument (phase 35): the tour guide is not here, so the stage keeps its ring.
    expect(mocks.flight.update.mock.calls).toEqual(Array(9).fill([MAX_FRAME_S, false]));
    expect(mocks.controlsUpdate.mock.calls).toEqual(Array(9).fill([MAX_FRAME_S]));
    expect(mocks.labels.refresh, 'one label refresh per frame, as the HUD updates').toHaveBeenCalledTimes(9);
  });

  it('runs the pipes’ stripes on animation time (faster at high speed, still while paused), lights the divert route while diverting and hands on the cleaning step', () => {
    const lye = { program: 'cip', step: 'lye', fluid: 'lye', stepIndex: 1, stepCount: 6, stepRemainingS: 600, tempC: 75, flowLph: 24_000 } as const;
    const at = (changes: Partial<Snapshot>, mode: Snapshot['liquid']['uhtMode'] = 'production', cleaning: Snapshot['liquid']['cleaning'] = null): unknown[] => {
      mocks.pipesUpdate.mockClear();
      world.update({ ...snapshot, ...changes, liquid: { ...snapshot.liquid, uhtMode: mode, cleaning } }, 0.02);
      return mocks.pipesUpdate.mock.calls[0];
    };
    expect(at({ speed: 1 })).toEqual([snapshot.line, 0.02, false, null, false]);
    const [, fastDtS] = at({ speed: 10_000 });
    expect(fastDtS).toBeCloseTo(0.02 * MAX_MOTION_RATE, 12);
    expect(at({ speed: 10_000, paused: true })).toEqual([snapshot.line, 0, false, null, false]);
    expect(at({ speed: 1 }, 'divert')).toEqual([snapshot.line, 0.02, true, null, false]);
    expect(at({ speed: 1 }, 'cip', lye).slice(2)).toEqual([false, { fluid: 'lye', flowLph: 24_000 }, false]);
    // The yogurt line's divert (phase 17) lights its own route, whatever the UHT plant does.
    const yogurtDivert = { yogurt: { ...snapshot.yogurt, heat: { ...snapshot.yogurt.heat, mode: 'divert' as const } } };
    expect(at({ speed: 1, ...yogurtDivert }).slice(2)).toEqual([false, null, true]);
  });
});

describe('when a guided tour is over', () => {
  /** A tour that a guide leads, standing at stage 3; then what ends it, and where the camera is sent afterwards. */
  const sentAfter = async (end: (bus: ViewBus) => void): Promise<unknown[]> => {
    const bus = createViewBus();
    const guided = createWorld({ append() {}, dataset: {} } as unknown as HTMLElement, bus, { guide: createGuideLink() });
    bus.emit({ type: 'tour', on: true, guide: 'vina' });
    bus.emit({ type: 'selectStage', stage: 3 });
    await vi.waitFor(() => expect(mocks.onGuideLeft).not.toBeNull());
    end(bus);
    mocks.flight.flyTo.mockClear();
    mocks.onGuideLeft?.(3);
    guided.dispose();
    mocks.onGuideLeft = null;
    return mocks.flight.flyTo.mock.calls;
  };

  it('gives the camera back to the stage, in its wide view', async () => {
    expect(await sentAfter((bus) => bus.emit({ type: 'tour', on: false }))).toEqual([[3]]);
  });

  // With motion reduced the camera is there at once, so that it no longer flies when the guide leaves.
  it('leaves the camera where it has been sent meanwhile: at the whole plant, or at another line’s stage', async () => {
    expect(await sentAfter((bus) => bus.emit({ type: 'overview' }))).toEqual([]);
    expect(await sentAfter((bus) => bus.emit({ type: 'selectStage', stage: 12 }))).toEqual([]);
  });
});

describe('in a browser without 3D', () => {
  it('lets the tour guide speak at every stage at once: nobody has to come', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => null, style: {}, dataset: {}, setAttribute() {}, append() {}, remove() {} }) });
    const guide = createGuideLink();
    const flat = createWorld({ append() {}, replaceChildren() {}, dataset: {} } as unknown as HTMLElement, createViewBus(), { guide });
    guide.cue.stop = 3;
    flat.update(snapshot, 0.02);
    expect(guide.state.thereAt).toBe(3);
    flat.dispose();
  });
});

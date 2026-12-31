import './styles/app.css';
import './styles/khmer.css';
import { checkPlantConfig, createGuideLink, createViewBus, createWalkLink, msToS, parseStages, type Command, type PlantConfig, type Snapshot } from './contracts';
import plantJson from './data/plant.json';
import stagesJson from './data/stages.json';
import { currentLang, watchLang } from './i18n';
import { createWorld } from './scene/world';
import { createSim } from './sim';
import { createMockSim } from './sim/mock';
import { hideLoading, showStopped } from './ui/appStatus';
import type { DebugPanel } from './ui/debugPanel';
import { createHud, type HudState } from './ui/hud';
import { openingLang, showLang } from './ui/language';
import { translatePage } from './ui/pageText';

/** The HUD and charts update 4 times a second (plan 07). */
const HUD_INTERVAL_S = 0.25;

function start(): void {
  const config: PlantConfig = plantJson;
  const problems = checkPlantConfig(config);
  if (problems.length > 0) throw new Error(`src/data/plant.json is not usable:\n${problems.join('\n')}`);
  const stages = parseStages(stagesJson);

  const appRoot = document.querySelector<HTMLElement>('#app');
  const viewport = document.querySelector<HTMLElement>('#viewport');
  if (!appRoot || !viewport) throw new Error('index.html must contain #app and #viewport');

  // ?mock runs the UI and 3D view on the mock snapshot instead of the model.
  const params = new URLSearchParams(location.search);
  const sim = params.has('mock') ? createMockSim(config) : createSim(config);

  const pending: Command[] = [];
  const dispatch = (command: Command): void => {
    pending.push(command);
  };
  // Rail clicks and 3D clicks both select a stage through this bus, so the panel and the camera agree.
  const bus = createViewBus();
  // The QA walk's keys and position, which the HUD and the 3D view share frame by frame (phase 33).
  const walk = createWalkLink();
  // The tour guide's words and hands, from the HUD, and whether he stands there yet, from the 3D view (phase 35).
  const guide = createGuideLink();
  // The separator, homogenizer, fillers and palletizer load their hero models over their grey boxes; ?greybox keeps the boxes.
  const world = createWorld(viewport, bus, { heroModels: !params.has('greybox'), walk, guide });
  const makeHud = (from?: HudState) => {
    if (currentLang() !== 'en' || from) translatePage(appRoot);
    return createHud(appRoot, dispatch, bus, stages, {
      setpoints: {
        uhtSetpointC: config.uht.setpointC,
        homogenizerStage1Bar: config.homogenizer.stage1Bar,
        fillerRatePacksPerH: config.fillers.ratePacksPerH,
        yogurtHeatC: config.yogurt.heat.setpointC,
        fermentTempC: config.yogurt.ferment.tempC,
        p8RateCupsPerH: config.yogurt.p8.rateCupsPerH,
        scmSolidsPct: config.scm.evaporator.solidsPct,
        scmSeedPct: config.scm.cooling.seedPct,
        scmRateCansPerH: config.scm.filler.rateCansPerH,
      },
      setpointMax: { fillerRatePacksPerH: config.fillers.maxRatePacksPerH },
      walk,
      guide,
      from,
    });
  };
  let hud = makeHud();
  let snapshot: Snapshot | null = null;
  // The other language (phase 34, D43): the plant runs on, and the HUD is built anew around what the viewer had picked.
  watchLang(() => {
    const kept = hud.state();
    hud.dispose();
    hud = makeHud(kept);
    if (snapshot) hud.update(snapshot);
  });

  // ?debug adds the lil-gui panel, loaded on demand so neither it nor lil-gui is in the main bundle.
  let debugPanel: DebugPanel | null = null;
  if (params.has('debug')) {
    void import('./ui/debugPanel').then(({ createDebugPanel }) => {
      debugPanel = createDebugPanel((command) => hud.dispatch(command), () => hud.sentSetpoints());
    });
  }

  let lastMs = performance.now();
  let sinceHudS = HUD_INTERVAL_S;
  let drawn = false;

  // The frame loop from plan 07, "Every frame".
  function frame(nowMs: number): void {
    try {
      const elapsedS = Math.max(0, msToS(nowMs - lastMs));
      // The sim and the camera count no frame as longer than maxFrameS, so a stall doesn't make the plant jump.
      const realDtS = Math.min(elapsedS, config.clock.maxFrameS);
      lastMs = nowMs;

      for (const command of pending.splice(0)) sim.dispatch(command); // 1. UI input → commands
      sim.step(realDtS); // 2. continuous steps, then due events
      snapshot = sim.snapshot(); // 3. one plain-object snapshot
      hud.frame(); // 4. what the HUD must do every frame: the QA walk's keys and map, the tour guide's words
      world.update(snapshot, realDtS); // 5. 3D scene from the snapshot

      // 6. HUD and charts, throttled on real time, not the clamped frame time: slow frames don't slow them down.
      sinceHudS += elapsedS;
      if (sinceHudS >= HUD_INTERVAL_S) {
        hud.update(snapshot);
        debugPanel?.update(snapshot);
        sinceHudS = 0;
      }

      world.render(); // 7. render
    } catch (error) {
      // The loop stops where it failed; the view says so, rather than freezing without a word.
      showStopped(error);
      throw error;
    }
    if (!drawn) {
      drawn = true;
      hideLoading();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function open(): void {
  try {
    start();
  } catch (error) {
    showStopped(error);
    throw error; // and the console keeps its stack
  }
}

// English needs no texts loaded, so it starts at once. Without its texts a Khmer page starts in English.
if (openingLang() === 'en') open();
else void showLang(openingLang()).then(open);

import {
  isScmStage,
  isYogurtStage,
  LINE_IDS,
  lineOfStage,
  SPEEDS,
  type Command,
  type Hud,
  type LineId,
  type SetpointKey,
  type Snapshot,
  type StageInfo,
  type ViewBus,
  type WalkLink,
} from '../contracts';
import { msg, t, tr } from '../i18n';
import { createAbout } from './about';
import { createBatchList } from './batchList';
import { el, onPress } from './dom';
import { createFillHistogram, FILL_SOURCES } from './fillHistogram';
import { createEventLog } from './eventLog';
import { createKpiStrip } from './kpiStrip';
import { createMachineNotes, notesFor } from './machineNotes';
import { createPipeLegend } from './pipeLegend';
import { createProductPicker } from './productPicker';
import { createScenarioLog, type BannerMemory } from './scenarioLog';
import { createScenarioMenu } from './scenarioMenu';
import { createScmBatchList } from './scmBatchList';
import { createSetpointSlider, SETPOINT_SLIDERS } from './setpointSlider';
import { createStagePanel, type PanelPart } from './stagePanel';
import { createStageRail } from './stageRail';
import { createStockList } from './stockList';
import { createTopBar, speedKey } from './topBar';
import { createProcessFlow } from './processFlow';
import { createTour, SCM_TOUR_STOP_S, YOGURT_TOUR_STOP_S, type Tour } from './tour';
import { createTrendChart, TREND_CHARTS } from './trendChart';
import { createTrendHistory, type TrendHistory } from './trends';
import { createViewTools } from './viewTools';
import type { Round } from './walk/round';
import { createYogurtBatchList } from './yogurtBatchList';

export interface HudOptions {
  /** The set points the sim starts from (plant.json), for a slider whose stage reports no set point of its own. */
  setpoints?: Partial<Record<SetpointKey, number>>;
  /** A slider's top where plant.json sets it: the filler rate's machine maximum. */
  setpointMax?: Partial<Record<SetpointKey, number>>;
  /**
   * The lines whose stages the rail and the info panel show (contracts v8): all by default, the rail grouped by line
   * (phase 16). The guided tour keeps to the UHT line; each other line that is shown has a tour of its own stages
   * (LINE_TOURS).
   */
  lines?: readonly LineId[];
  /** What the QA walk shares with the 3D view (phase 33, D39): the same object createWorld is given. No walk without it. */
  walk?: WalkLink;
  /** What the viewer had picked in the HUD that this one takes over from (phase 34). */
  from?: HudState;
}

/** What a HUD knows that the sim does not: handed to the HUD that is built in another language while the plant runs. */
export interface HudState {
  stage: StageInfo['id'] | null;
  batch: number | null;
  setpoints: Partial<Record<SetpointKey, number>>;
  history: TrendHistory;
  /** Which scenario's banner is put away. */
  banner: BannerMemory;
  /** The QA round so far. What was written down stays in the language it was written in. */
  round?: Round | undefined;
}

/** The HUD, plus the way into the sim it uses, for other controls (the ?debug panel) to share. */
export interface MainHud extends Hud {
  /** Sends a command as the HUD's own controls do, so the HUD knows of every set point sent. */
  dispatch(command: Command): void;
  /** The last value sent for each set point, from plant.json's on. */
  sentSetpoints(): Partial<Record<SetpointKey, number>>;
  /** For `from`: read it before dispose(). */
  state(): HudState;
}

/** The tours beside the guided one, each through its own line's stages: the yogurt's (phase 20), the condensed milk's (phase 32). */
const LINE_TOURS: readonly { line: LineId; name: string; stopS: number }[] = [
  { line: 'yogurt', name: msg('Yogurt'), stopS: YOGURT_TOUR_STOP_S },
  { line: 'scm', name: msg('Condensed milk'), stopS: SCM_TOUR_STOP_S },
];

/**
 * Focus in one of these keeps Space for itself: it presses a button, types a space, opens a select.
 * Not a rail button the mouse clicked (stageRail.ts): the other buttons hand focus back after a click.
 */
const SPACE_TAKERS = 'button, input, select, textarea, summary, [contenteditable]:not([contenteditable="false"])';
/** Focus in one of these keeps digits and Escape for itself; a range slider takes neither. */
const TEXT_TAKERS = 'input:not([type="range"]), select, textarea, [contenteditable]:not([contenteditable="false"])';

/**
 * The one-screen HUD (plan 08) in the app root of index.html: the top bar (#bar), the stage
 * rail (#rail), the event log (#log), the info panel (#panel) and the KPI strip (#kpis).
 *
 * The bar's buttons and keys, and the panel's set-point sliders, send Commands through `dispatch`.
 * The trends record the snapshot on every update, whichever stage is shown, so a chart opened later
 * already has the last few sim hours. Stage selection runs only
 * through the view bus: a rail click emits selectStage, and the rail and the panel follow every
 * selectStage on the bus, whether it came from the rail or from a click in the 3D view, and
 * every overview event, which clears the selection.
 *
 * Keys, anywhere on the page: Space pauses and resumes (unless the keyboard put focus on a button
 * or a form control, which use Space themselves; after a mouse click Space stays the clock's);
 * 1–5 pick the speeds ×1 to ×10,000; Escape goes back to the whole plant (the overview event,
 * like the rail's "Whole plant"), and with nothing picked it leaves the full view; F fills the window with the 3D view
 * (phase 33, viewTools.ts); arrows move along the rail while it has focus. On the QA walk the walk's own keys come first
 * (walk/walkKeys.ts); Space and the digits stay the clock's there too.
 */
export function createHud(
  root: HTMLElement,
  dispatch: (command: Command) => void,
  bus: ViewBus,
  stages: readonly StageInfo[],
  options: HudOptions = {},
): MainHud {
  const lines = options.lines ?? LINE_IDS;
  const shownStages = stages.filter((info) => lines.includes(lineOfStage(info.id)));
  const stagesOf = (line: LineId): readonly StageInfo[] => stages.filter((info) => lineOfStage(info.id) === line);
  const part = (selector: string): HTMLElement => {
    const node = root.querySelector<HTMLElement>(selector);
    if (!node) throw new Error(`createHud needs a ${selector} element inside the app root (see index.html)`);
    return node;
  };
  const barRoot = part('#bar');
  const viewRoot = part('.view');
  const railRoot = part('#rail');
  const logRoot = part('#log');
  const panelRoot = part('#panel');
  const kpiRoot = part('#kpis');

  // Every DOM listener the HUD adds takes this signal, so dispose() removes them all at once.
  const listeners = new AbortController();
  const { signal } = listeners;

  // The last value sent for each set point, from plant.json on: shown by a slider whose stage doesn't report it.
  const sentSetpoints: Partial<Record<SetpointKey, number>> = { ...options.setpoints, ...options.from?.setpoints };
  const send = (command: Command): void => {
    if (command.type === 'setSetpoint') sentSetpoints[command.key] = command.value;
    dispatch(command);
  };

  // The batch picked last, from the batch list or a block in the 3D view (selectBatch on the bus).
  let selectedBatch: number | null = options.from?.batch ?? null;

  const history = options.from?.history ?? createTrendHistory();
  const panelParts = (stage: StageInfo['id'], host: HTMLElement): PanelPart[] => {
    const built: PanelPart[] = [];
    // The yogurt and condensed milk stages' process flow, step by step, first under the live values (phases 22, 32).
    if (isYogurtStage(stage) || isScmStage(stage)) built.push(createProcessFlow(host, stage));
    // A machine explained, under the flow (phase 28): the holding cell, Line P8, the Elmar filler, the Angelus seamer …
    if (notesFor(stage).length > 0) built.push(createMachineNotes(host, stage));
    const chart = TREND_CHARTS[stage];
    if (chart) built.push(createTrendChart(host, stage, chart, history));
    // The cups' (stage 15, phase 18) and the cans' (stage 21) fill weights, above their filler's rate slider.
    const weights = FILL_SOURCES[stage];
    if (weights) built.push(createFillHistogram(host, weights));
    const spec = SETPOINT_SLIDERS[stage];
    if (spec) {
      const max = options.setpointMax?.[spec.key];
      const slider = max !== undefined && max > spec.min ? { ...spec, max } : spec;
      built.push(createSetpointSlider(host, stage, slider, send, () => sentSetpoints[slider.key]));
    }
    if (stage === 9) {
      built.push(createBatchList(host, { selected: () => selectedBatch, onSelect: (batchId) => bus.emit({ type: 'selectBatch', batchId }), dispatch: send }));
    }
    if (stage === 10) built.push(createStockList(host));
    if (stage === 11) built.push(createProductPicker(host, send));
    // The yogurt batches in the cold chain (phase 19), beside the milk's in stage 9.
    if (stage === 16) built.push(createYogurtBatchList(host));
    // The condensed milk's batches in the can store (phase 32).
    if (stage === 22) built.push(createScmBatchList(host));
    return built;
  };

  const bar = createTopBar(barRoot, send, signal);
  const scenarioLog = createScenarioLog(viewRoot, signal, options.from?.banner);
  const scenarioMenu = createScenarioMenu({
    dispatch: send,
    onStarted: (stage) => bus.emit({ type: 'selectStage', stage }),
    onOpenLog: () => scenarioLog.open(),
    signal,
  });
  barRoot.append(scenarioMenu.root);
  const about = createAbout(barRoot, signal);
  const rail = createStageRail(railRoot, shownStages, (stage) => bus.emit({ type: 'selectStage', stage }), signal);
  const log = createEventLog(logRoot);
  const panel = createStagePanel(panelRoot, shownStages, panelParts);
  const kpis = createKpiStrip(kpiRoot);
  const legend = createPipeLegend(viewRoot);
  const viewTools = createViewTools({
    app: root,
    view: viewRoot,
    viewport: part('#viewport'),
    bus,
    walk: options.walk,
    stages: shownStages,
    dispatch: send,
    stage: () => panel.stage,
    round: options.from?.round,
    signal,
  });

  let lastSnapshot: Snapshot | null = null;

  const stopListening = bus.on((event) => {
    if (event.type === 'selectStage') {
      rail.select(event.stage);
      panel.show(event.stage, lastSnapshot);
      // The KPI strip shows the selected stage's line: the milk's group, the yogurt line's (phase 16) or the condensed milk's.
      kpis.showLine(lineOfStage(event.stage));
    } else if (event.type === 'overview') {
      rail.clear();
      panel.clear();
      kpis.showLine('uht');
    } else if (event.type === 'selectBatch') {
      selectedBatch = event.batchId;
      // A batch lives in quarantine: its stage 9 panel lists it, picked, whichever stage was shown. A pick in
      // the list itself leaves the panel where it is scrolled to.
      if (panel.stage !== 9) {
        rail.select(9);
        panel.show(9, lastSnapshot);
        kpis.showLine('uht');
      } else if (lastSnapshot) {
        panel.update(lastSnapshot);
      }
    }
  });

  // index.html's "Whole plant" link in the rail head, as in the preview. Like the top bar's
  // buttons, it hands focus back to the page after a mouse click, so Space then pauses.
  const overview = railRoot.querySelector<HTMLButtonElement>('button[data-testid="overview"]');
  if (overview) onPress(overview, () => bus.emit({ type: 'overview' }), signal);

  // The guided tour starts from the rail head too, before "Whole plant": it walks the rail's stages in order.
  const tourButton = el('button', 'link tour-open', tr('Tour'));
  tourButton.type = 'button';
  tourButton.dataset.testid = 'tour';
  tourButton.title = tr('Guided tour: stages 1 to 10 with a caption each, about 3 minutes');
  tourButton.setAttribute('aria-pressed', 'false');
  if (overview) overview.before(tourButton);
  else railRoot.querySelector('.rail-head')?.append(tourButton);
  // Then a tour of each other line shown (LINE_TOURS), about 2 minutes each. Starting one tour stops the others.
  const tours: Tour[] = [];
  const stopOthers = (own: Tour | undefined): void => {
    for (const other of tours) if (other !== own) other.stop();
  };
  const guided = createTour({ bus, stages: stagesOf('uht'), view: viewRoot, button: tourButton, signal, beforeStart: () => stopOthers(guided) });
  tours.push(guided);
  let after: HTMLElement = tourButton;
  for (const { line, name: english, stopS } of LINE_TOURS) {
    const name = tr(english);
    const own = lines.includes(line) ? stagesOf(line) : [];
    if (own.length === 0) continue;
    // In the line's own group header (phase 21), so the rail head keeps one row; beside the tour where the rail is ungrouped.
    const groupHead = rail.groupHead(line);
    const button = el('button', groupHead ? 'link tour-open tour-group' : 'link tour-open', groupHead ? tr('Tour') : t`${name} tour`);
    button.type = 'button';
    button.dataset.testid = `tour-${line}`;
    button.title = t`${name} tour: stages ${own[0]?.id ?? ''} to ${own.at(-1)?.id ?? ''} with a caption each, about 2 minutes`;
    button.setAttribute('aria-label', t`${name} tour`);
    button.setAttribute('aria-pressed', 'false');
    if (groupHead) groupHead.append(button);
    else after.after(button);
    after = button;
    const tour: Tour = createTour({
      bus,
      stages: own,
      view: viewRoot,
      button,
      signal,
      stopS,
      testIdSuffix: `-${line}`,
      stepText: (stage, index, stops) => t`${name} line · stage ${stage.id} (${index + 1} of ${stops}) · ${tr(stage.name)}`,
      beforeStart: () => stopOthers(tour),
    });
    tours.push(tour);
  }

  const doc = root.ownerDocument;
  doc.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof Element ? event.target : null;
      // An open dialog (About) keeps every key: Escape closes it, Space and digits do nothing to the sim.
      if (target?.closest('dialog[open]')) return;
      if (event.key === 'Escape') {
        if (target?.closest(TEXT_TAKERS)) return;
        if (viewTools.callOff()) return;
        if (panel.stage !== null || !viewTools.leaveFull()) bus.emit({ type: 'overview' });
        return;
      }
      if (event.key.toLowerCase() === 'f' && !target?.closest(TEXT_TAKERS)) {
        if (!event.repeat) viewTools.toggleFull();
        return;
      }
      if (event.key === ' ') {
        if (target?.closest(SPACE_TAKERS) && !rail.clickFocused(target)) return;
        event.preventDefault(); // no page scroll on narrow screens
        if (!event.repeat) bar.togglePause(); // holding Space must not flicker the clock
        return;
      }
      const speed = SPEEDS.find((preset) => speedKey(preset) === event.key);
      if (speed !== undefined && !target?.closest(TEXT_TAKERS)) {
        event.preventDefault();
        bar.pickSpeed(speed);
      }
    },
    { signal },
  );

  // Taken over from the HUD before, without a word on the bus: the camera stays where the viewer has it.
  const shown = options.from?.stage ?? null;
  if (shown !== null) {
    rail.select(shown);
    panel.show(shown, null);
    kpis.showLine(lineOfStage(shown));
  }

  return {
    update(snapshot: Snapshot) {
      lastSnapshot = snapshot;
      history.record(snapshot);
      bar.update(snapshot);
      scenarioMenu.update(snapshot);
      scenarioLog.update(snapshot);
      for (const tour of tours) tour.update(performance.now());
      rail.update(snapshot);
      log.update(snapshot);
      panel.update(snapshot);
      kpis.update(snapshot);
      legend.update(snapshot);
      viewTools.update(snapshot);
    },
    frame: () => viewTools.frame(),
    dispatch: send,
    sentSetpoints: () => ({ ...sentSetpoints }),
    state: () => ({ stage: panel.stage, batch: selectedBatch, setpoints: { ...sentSetpoints }, history, banner: scenarioLog.banner(), round: viewTools.round }),
    dispose() {
      listeners.abort();
      stopListening();
      bar.dispose();
      scenarioMenu.dispose();
      scenarioLog.dispose();
      for (const tour of tours) {
        tour.stop(); // so the 3D view hears that it is over
        tour.dispose();
      }
      tourButton.remove();
      about.dispose();
      rail.dispose();
      log.dispose();
      panel.dispose();
      kpis.dispose();
      legend.dispose();
      viewTools.dispose();
    },
  };
}

// The tour with captions alone (plan 08: "the camera visits stages 1–10 in order with a two-line caption each, about 3
// minutes in total"; phase 5), and beside it a tour of each other line, the same code with its own stops, stop length
// and caption: the yogurt line's stages 11–16 (phase 20) and the condensed milk line's 17–22 (phase 32), about 2 minutes
// each. Since phase 35 a guide leads the tours (guide/guideTour.ts); this one is for a viewer who would rather read, and for
// when the guide cannot load; tours.ts chooses. The tour selects each stage in turn through the view bus, as a rail click
// does, so the camera flies there and the panel follows; a caption over the 3D view shows the stage's two
// lines from src/data/stages.json. It runs on real time, paused sim or not, and stops on any other
// selection, on Escape (the overview event), when the viewer takes the camera (the scene's tour-off event),
// or from its own Stop button. At the end it goes back to the whole plant.
import type { StageId, StageInfo, ViewBus } from '../contracts';
import { t, tr } from '../i18n';
import { el, onPress, setAttr, setText } from './dom';

/** Real seconds at each stage: 10 stops make the plan's 3 minutes. */
export const TOUR_STOP_S = 18;

/** Real seconds at each of the yogurt tour's 6 stops: about 2 minutes (phase 20). */
export const YOGURT_TOUR_STOP_S = 20;

/** Real seconds at each of the condensed milk tour's 6 stops: about 2 minutes (phase 32). */
export const SCM_TOUR_STOP_S = 20;

/** Where the tour is `elapsedS` in: the stop's index, or `done` once the last stop is over. */
export function tourStop(elapsedS: number, stops: number, stopS: number = TOUR_STOP_S): { index: number; done: boolean } {
  const index = Math.floor(Math.max(0, elapsedS) / stopS);
  return index >= stops ? { index: stops - 1, done: true } : { index, done: false };
}

export interface Tour {
  readonly running: boolean;
  /** Begins at a stop, the first by default. */
  start(from?: number): void;
  stop(): void;
  /** Moves the tour on; nowMs is real time (performance.now()). */
  update(nowMs: number): void;
  dispose(): void;
}

export interface TourOptions {
  bus: ViewBus;
  stages: readonly StageInfo[];
  /** The 3D view's box, where the caption goes. */
  view: HTMLElement;
  signal: AbortSignal;
  /** Real seconds at each stop; TOUR_STOP_S by default. */
  stopS?: number | undefined;
  /** Appended to the caption's and its buttons' test ids, to tell a second tour's apart ("-yogurt"). */
  testIdSuffix?: string;
  /** The caption's first line: "Stage 4 of 10 · UHT Treatment". */
  stepText(stage: StageInfo, index: number, stops: number): string;
  /** The tour has begun or is over: its button shows it. */
  onChange(running: boolean): void;
  /** It has come to its end, or the viewer has stopped it with its button. */
  onOver(atEnd: boolean): void;
  /** The viewer wants the guide from this stop on (phase 35); without it there is no button for that. */
  onCallGuide?: ((stop: number) => void) | undefined;
  /** The guide who would come, in the viewer's language. */
  guideName(): string;
}

export function createTour({ bus, stages, view, signal, stopS = TOUR_STOP_S, testIdSuffix = '', stepText, onChange, onOver, onCallGuide, guideName }: TourOptions): Tour {
  const caption = el('section', 'overlay overlay-tour');
  caption.dataset.testid = `tour-caption${testIdSuffix}`;
  caption.setAttribute('role', 'status');
  caption.setAttribute('aria-live', 'polite');
  caption.hidden = true;
  const step = el('p', 'tour-step');
  const lines = [el('p', 'tour-line'), el('p', 'tour-line')] as const;
  const progress = el('div', 'tour-progress');
  const bar = el('i');
  progress.append(bar);
  const buttons = el('div', 'tour-buttons');
  const button = (testId: string, text: string): HTMLButtonElement => {
    const node = el('button', 'btn tour-stop', text);
    node.type = 'button';
    node.dataset.testid = `${testId}${testIdSuffix}`;
    buttons.append(node);
    return node;
  };
  const call = onCallGuide ? button('tour-guide', '') : null;
  if (call && onCallGuide) onPress(call, () => onCallGuide(shownIndex), signal);
  const stopButton = button('tour-stop', tr('Stop tour'));
  caption.append(step, ...lines, progress, buttons);
  view.append(caption);

  let startedMs: number | null = null;
  let shownIndex = -1;
  /** True while the tour itself emits, so its own selections don't stop it. */
  let emitting = false;

  function show(index: number): void {
    const stage = stages[index];
    if (!stage) return;
    shownIndex = index;
    emitting = true;
    bus.emit({ type: 'selectStage', stage: stage.id as StageId });
    emitting = false;
    setText(step, stepText(stage, index, stages.length));
    setText(lines[0], tr(stage.tourCaption[0]));
    setText(lines[1], tr(stage.tourCaption[1]));
  }

  function finish(goHome: boolean): void {
    if (startedMs === null) return;
    startedMs = null;
    shownIndex = -1;
    caption.hidden = true;
    onChange(false);
    emitting = true;
    bus.emit({ type: 'tour', on: false });
    if (goHome) bus.emit({ type: 'overview' });
    emitting = false;
  }

  const tour: Tour = {
    get running() {
      return startedMs !== null;
    },
    start(from = 0) {
      if (startedMs !== null || stages.length === 0) return;
      startedMs = performance.now() - from * stopS * 1_000;
      if (call) {
        setText(call, t`Call ${guideName()}`);
        setAttr(call, 'title', t`Let ${guideName()} go on with the tour, by voice`);
      }
      caption.hidden = false;
      onChange(true);
      emitting = true;
      bus.emit({ type: 'tour', on: true });
      emitting = false;
      show(from);
      bar.style.width = `${((100 * from) / stages.length).toFixed(1)}%`;
    },
    stop: () => finish(false),
    update(nowMs) {
      if (startedMs === null) return;
      const elapsedS = (nowMs - startedMs) / 1_000;
      const { index, done } = tourStop(elapsedS, stages.length, stopS);
      if (done) {
        finish(true);
        return onOver(true);
      }
      if (index !== shownIndex) show(index);
      bar.style.width = `${Math.min(100, (100 * elapsedS) / (stopS * stages.length)).toFixed(1)}%`;
    },
    dispose() {
      stopListening();
      caption.remove();
    },
  };

  // Anything else that moves the view ends the tour where it is: a rail or 3D click, Escape or "Whole plant",
  // the viewer taking the camera (the scene says tour off), a batch picked in quarantine.
  const stopListening = bus.on((event) => {
    if (emitting || startedMs === null) return;
    if (event.type === 'tour' ? !event.on : true) finish(false);
  });
  const stopped = (): void => {
    tour.stop();
    onOver(false);
  };
  onPress(stopButton, stopped, signal);
  return tour;
}

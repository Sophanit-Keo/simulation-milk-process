// The two buttons over the 3D view (phase 33, D39 and D40): "Walk the plant", which brings the QA inspector in, and "Full
// view". The walk's screen comes in a chunk of its own the first time it is asked for, so a viewer who only watches the
// plant never loads it.
import type { Command, Snapshot, StageId, StageInfo, ViewBus, WalkLink } from '../contracts';
import { msg, tr } from '../i18n';
import { el, onPress, setAttr, setText } from './dom';
import type { FullView } from './fullView';
import type { Round } from './walk/round';
import type { WalkHud } from './walk/walkHud';

export interface ViewToolsOptions {
  app: HTMLElement;
  /** The 3D view's box, over which the buttons and the walk's screen lie. */
  view: HTMLElement;
  viewport: HTMLElement;
  bus: ViewBus;
  /** The page's full view, which outlives this HUD (fullView.ts). */
  full: FullView;
  /** What the walk shares with the 3D view; without it there is no walk, only the full view. */
  walk: WalkLink | undefined;
  stages: readonly StageInfo[];
  dispatch(command: Command): void;
  /** The stage on the panel, by whose machine the walk begins, or null. */
  stage(): StageId | null;
  /** The QA round so far, from the HUD that this one takes over from. */
  round?: Round | undefined;
  signal: AbortSignal;
}

export interface ViewTools {
  /** The buttons over the 3D view, in a row. */
  readonly root: HTMLElement;
  /** The QA round so far, once there has been a walk. */
  readonly round: Round | undefined;
  /** F. */
  toggleFull(): void;
  /** Escape: calls off a walk that is still loading. True if there was one. */
  callOff(): boolean;
  /** Escape with nothing else to close. True if the view was full. */
  leaveFull(): boolean;
  frame(): void;
  update(snapshot: Snapshot): void;
  dispose(): void;
}

/** Some browsers keep a file that failed to load as failed until the page is loaded anew. */
const FAILED = msg('The walk could not load. Check the connection and try again, or reload the page.');

export function createViewTools({ app, view, viewport, bus, full, walk, stages, dispatch, stage, round, signal }: ViewToolsOptions): ViewTools {
  const root = el('div', 'view-tools');
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', tr('3D view'));
  const button = (label: string, testId: string, title: string): HTMLButtonElement => {
    const node = el('button', 'btn view-tool', label);
    node.type = 'button';
    node.dataset.testid = testId;
    node.title = title;
    return node;
  };
  const walkButton = button(tr('Walk the plant'), 'walk', tr('Walk through the plant as its quality inspector, and check it'));
  walkButton.classList.add('walk-open');
  const fullButton = button('', 'full-view', '');
  fullButton.setAttribute('aria-keyshortcuts', 'F');
  const note = el('p', 'view-note');
  note.setAttribute('role', 'status');
  note.dataset.testid = 'view-note';
  note.hidden = true;
  if (walk) root.append(walkButton);
  root.append(fullButton, note);
  const wait = el('p', 'overlay overlay-loading view-wait');
  wait.setAttribute('role', 'status');
  wait.dataset.testid = 'view-wait';
  const dot = el('span', 'loading-dot');
  dot.setAttribute('aria-hidden', 'true');
  wait.append(dot, tr('Getting the inspector ready…'));
  wait.hidden = true;
  view.append(root, wait);

  let walkHud: WalkHud | null = null;
  let loading = false;
  let snapshot: Snapshot | null = null;
  /** The view was full before the walk began, and stays so after it. */
  let wasFull = false;
  /** The walk was begun with the keyboard: its button gets the focus back. */
  let byKeyboard = false;

  const walking = (): boolean => app.dataset.walk !== undefined;
  const setPhase = (phase: 'coming' | 'on' | null): void => {
    if (phase) app.dataset.walk = phase;
    else delete app.dataset.walk;
    wait.hidden = phase !== 'coming';
  };
  const showFull = (): void => {
    setText(fullButton, full.on ? tr('Leave full view') : tr('Full view'));
    setAttr(fullButton, 'title', full.on ? tr('Back to the rail, the log and the KPIs (F or Esc)') : tr('The 3D view over the whole window (F)'));
  };
  full.watch({ onChange: showFull, staysInWindow: walking }, signal);
  showFull();

  const over = (failed: boolean): void => {
    setPhase(null);
    if (!wasFull) full.leave();
    note.hidden = !failed;
    if (failed) setText(note, tr(FAILED));
    if (byKeyboard) walkButton.focus();
  };
  const start = (): void => {
    if (!walk || walking()) return;
    note.hidden = true;
    wasFull = full.on;
    byKeyboard = walkButton.matches(':focus-visible');
    // At once, while the browser still counts it as the viewer's click: later it would refuse the whole screen.
    setPhase('coming');
    full.enter();
    if (walkHud) return walkHud.start(stage());
    if (loading) return; // called off and asked for again: it begins once it is there
    loading = true;
    import('./walk/walkHud').then(
      ({ createWalkHud }) => {
        loading = false;
        if (signal.aborted) return;
        walkHud = createWalkHud({
          view,
          viewport,
          bus,
          link: walk,
          stages,
          fullView: full,
          dispatch,
          round,
          onPhase: (phase) => {
            if (phase === 'on' || phase === 'coming') setPhase(phase);
            else over(phase === 'failed');
          },
        });
        if (snapshot) walkHud.update(snapshot);
        if (walking()) walkHud.start(stage());
      },
      (error: unknown) => {
        loading = false;
        console.error('The walk could not load:', error);
        if (walking()) over(true);
      },
    );
  };

  onPress(walkButton, start, signal);
  const toggleFull = (): void => {
    if (walking()) return;
    if (full.on) full.leave();
    else full.enter();
  };
  onPress(fullButton, toggleFull, signal);

  return {
    root,
    get round() {
      return walkHud?.game.round ?? round;
    },
    toggleFull,
    callOff() {
      if (!walking() || walkHud) return false; // once it has loaded it has an Escape of its own
      over(false);
      return true;
    },
    leaveFull() {
      if (!full.on || walking()) return false;
      full.leave();
      return true;
    },
    frame: () => walkHud?.frame(),
    update(next) {
      snapshot = next;
      walkHud?.update(next);
    },
    dispose() {
      walkHud?.dispose();
      if (walking()) {
        // The walk ends with its HUD, and so does the full view if it was the walk's.
        setPhase(null);
        if (!wasFull) full.leave();
      }
      wait.remove();
      root.remove();
    },
  };
}

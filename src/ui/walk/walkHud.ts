// The screen of the QA walk (phase 33, D40): over a 3D view that fills the window, where to go next, a small map, the
// machine in reach, the card, the board and the keys. It draws what the game says (walkGame.ts) and calls it for a key or
// a button. The HUD loads it, and its styles, when the viewer first asks for the walk.
import styles from '../../styles/walk.css?inline';
import { ZONE_NAMES, type Command, type Snapshot, type StageId, type StageInfo, type ViewBus, type WalkLink } from '../../contracts';
import { msg, t, tr } from '../../i18n';
import { el, onPress, setAttr, setText } from '../dom';
import { formatNumber, withUnit } from '../format';
import type { FullView } from '../fullView';
import { checkAt, CHECKS } from './checks';
import { createIcon, setIcon, type IconId } from './icons';
import { createPlantMap } from './plantMap';
import type { Round } from './round';
import { createWalkBoard } from './walkBoard';
import { createWalkCard, keyButton, VERDICT_TEXT } from './walkCard';
import { createWalkGame, ROUND_LENGTH, type WalkGame } from './walkGame';
import { bindWalkKeys, createStick, type WalkCommandId } from './walkKeys';

/** The keys show this long when the first walk begins; H brings them back. */
const HINTS_S = 25;
/** Within this the objective says that they are there, not how far it is. */
const THERE_M = 1;

export interface WalkHudOptions {
  /** The 3D view's box, over which it lies. */
  view: HTMLElement;
  viewport: HTMLElement;
  bus: ViewBus;
  link: WalkLink;
  stages: readonly StageInfo[];
  fullView: FullView;
  dispatch(command: Command): void;
  /** A round to go on with; a new one without it. */
  round?: Round | undefined;
  /** The walk has begun, ended or failed. */
  onPhase(phase: WalkGame['phase']): void;
}

export interface WalkHud {
  readonly game: WalkGame;
  start(stage: StageId | null): void;
  frame(): void;
  update(snapshot: Snapshot): void;
  dispose(): void;
}

const CLICK = msg('Click');
const HINTS: readonly (readonly [string, string])[] = [
  ['W A S D', msg('walk')],
  ['Shift', msg('run')],
  ['← →', msg('turn, or drag')],
  ['L', msg('look with the mouse')],
  ['E', msg('inspect, write down')],
  ['G', msg('to the next check')],
  [CLICK, msg('to that machine')],
  ['M', msg('map and round')],
  ['V', msg('through their eyes')],
  ['Esc', msg('back, leave')],
];

export function createWalkHud({ view, viewport, bus, link, stages, fullView, dispatch, round: begun, onPhase }: WalkHudOptions): WalkHud {
  const { state } = link;
  const listeners = new AbortController();
  const { signal } = listeners;
  const root = el('div', 'walk');
  root.dataset.testid = 'walk-hud';
  root.hidden = true;

  let phase: WalkGame['phase'] = 'off';
  let hintsLeftS = HINTS_S;
  let hintsHeld = false;
  let lastMs = performance.now();
  let lastSnapshot: Snapshot | null = null;

  const game = createWalkGame({ bus, link, dispatch, onChange: () => show(), round: begun });

  /* where to go */
  const aim = el('section', 'walk-aim walk-glass');
  aim.setAttribute('aria-label', tr('Where to go next'));
  const hall = el('p', 'walk-hall');
  hall.dataset.testid = 'walk-hall';
  const arrow = createIcon('arrow');
  const arrowBox = el('span', 'walk-arrow');
  arrowBox.append(arrow);
  const goalEyebrow = el('p', 'eyebrow');
  const goalName = el('p', 'walk-goal');
  goalName.dataset.testid = 'walk-goal';
  const goalM = el('span', 'walk-goal-m');
  goalM.dataset.testid = 'walk-goal-m';
  const goalText = el('div');
  goalText.append(goalEyebrow, goalName);
  const goalRow = el('div', 'walk-goal-row');
  goalRow.append(arrowBox, goalText, goalM);
  const go = keyButton('btn', 'walk-go', tr('Take me there'), 'G');
  onPress(go.root, () => press('go'), signal);
  const note = el('p', 'walk-note', tr('Something stands in the way there. Walk round it, or pick another check.'));
  note.dataset.testid = 'walk-note';
  note.hidden = true;
  // How much of the round is done.
  const progress = el('div', 'walk-progress');
  progress.setAttribute('aria-hidden', 'true'); // the board says it in words
  const progressBar = el('i');
  progress.append(progressBar);
  aim.append(hall, goalRow, go.root, note, progress);

  /* the toolbar */
  const tools = el('div', 'walk-tools');
  tools.setAttribute('role', 'group');
  tools.setAttribute('aria-label', tr('The walk'));
  const tool = (icon: IconId, testId: string, label: string, key: string, command: WalkCommandId | 'leave'): { root: HTMLButtonElement; icon: SVGSVGElement } => {
    const button = el('button', 'btn walk-tool walk-glass');
    button.type = 'button';
    button.dataset.testid = testId;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-keyshortcuts', key);
    button.title = `${label} (${key})`;
    const drawing = createIcon(icon);
    button.append(drawing, el('kbd', '', key));
    onPress(button, () => press(command), signal);
    tools.append(button);
    return { root: button, icon: drawing };
  };
  const boardTool = tool('map', 'walk-board-open', tr('Map and round'), 'M', 'board');
  const cameraTool = tool('eye', 'walk-camera', tr('See through their eyes'), 'V', 'camera');
  const screenTool = tool('screen', 'walk-screen', tr('Full screen'), 'F', 'screen');
  screenTool.root.hidden = !fullView.canScreen;
  const hintsTool = tool('keys', 'walk-hints-open', tr('Keys'), 'H', 'hints');
  const leaveTool = tool('leave', 'walk-leave', tr('Leave the walk'), 'Esc', 'leave');
  leaveTool.root.classList.add('walk-leave');

  /* the small map, the machine in reach, the keys */
  const map = createPlantMap('small');
  const mapBox = el('div', 'walk-map walk-glass');
  mapBox.append(map.root);
  const side = el('div', 'walk-side'); // one column, so that the map stays clear of the objective however long that gets
  side.append(aim, mapBox);
  const act = keyButton('btn walk-prompt walk-glass', 'walk-act', '', 'E');
  act.root.append(act.label); // the key first: the one to press
  onPress(act.root, () => press('act'), signal);
  act.root.hidden = true;
  const hints = el('dl', 'walk-hints walk-glass');
  hints.dataset.testid = 'walk-hints';
  for (const [key, what] of HINTS) {
    const row = el('div');
    const term = el('dt');
    for (const one of key.split(' ')) term.append(el('kbd', '', one === CLICK ? tr(one) : one));
    row.append(term, el('dd', '', tr(what)));
    hints.append(row);
  }

  /* the card and the board */
  const card = createWalkCard(game, stages, signal);
  const board = createWalkBoard(game, signal);

  const said = el('p', 'visually-hidden');
  said.setAttribute('aria-live', 'polite');
  said.dataset.testid = 'walk-said';

  const press = (command: WalkCommandId | 'leave'): void => {
    if (command === 'act') game.act();
    else if (command === 'go') game.goThere();
    else if (command === 'board') game.toggleBoard();
    else if (command === 'camera') game.toggleCamera();
    else if (command === 'screen') fullView.toggleScreen();
    else if (command === 'hints') {
      hintsHeld = hints.hidden !== false;
      hintsLeftS = 0;
      showHints();
    } else if (command === 'look') keys.look(!keys.looking);
    else if (command === 'back' && keys.looking) keys.look(false);
    else if (command === 'leave' || !game.back()) game.leave();
  };
  const keys = bindWalkKeys({
    input: link.input,
    viewport,
    active: () => game.phase === 'on' || game.phase === 'coming',
    leading: () => game.phase === 'on' && !game.board,
    press,
    onLook: (on) => {
      root.dataset.look = String(on);
      if (on) say(tr('The mouse turns the view. Press L or Escape to have it back.'));
    },
    signal,
  });
  // With the mouse look on, a click is the hand: there is no pointer to aim with.
  viewport.addEventListener('click', () => keys.looking && game.phase === 'on' && game.act(), { signal });
  const stick = createStick(keys.steering, signal);

  // The styles come inside this chunk: as a file of its own, one that failed to load would be left out of a second try.
  const style = el('style', '', styles);
  root.append(side, tools, act.root, hints, stick, card.root, board.root, said);
  view.ownerDocument.head.append(style);
  view.append(root);

  const say = (text: string): void => setText(said, text);

  function showHints(): void {
    hints.hidden = !hintsHeld && (hintsLeftS <= 0 || game.card !== null);
    setAttr(hintsTool.root, 'aria-pressed', String(!hints.hidden));
  }

  let spokenCard: string | null = null;
  let spokenDone = false;
  /** After anything in the game has changed. */
  function show(): void {
    if (game.phase !== phase) {
      phase = game.phase;
      root.dataset.phase = phase;
      root.hidden = phase !== 'on' && phase !== 'coming';
      if (phase !== 'on') {
        keys.steering.letGo();
        keys.look(false);
      } else {
        map.build(state.halls, state.machines);
        board.map.build(state.halls, state.machines);
        say(tr('You are in the plant, as its quality inspector. W A S D or the arrow keys walk, G takes you to the next check.'));
      }
      for (const part of [aim, tools, mapBox, stick]) part.hidden = phase !== 'on';
      onPhase(phase);
    }
    if (phase !== 'on') act.root.hidden = true; // the keys may already show while the walk loads
    if (game.board) {
      keys.steering.letGo();
      keys.look(false);
    }
    const { goal, round } = game;
    const { done } = round.counts();
    if (goal) {
      setText(goalEyebrow, goal.check ? t`Check ${CHECKS.indexOf(goal.check) + 1} of ${ROUND_LENGTH}` : tr('On the way to')); // its number on the map
      setText(goalName, tr(goal.check?.title ?? goal.machine.label));
    } else {
      setText(goalEyebrow, t`All ${ROUND_LENGTH} checks made`);
      setText(goalName, tr('The round is complete'));
    }
    progressBar.style.width = `${((100 * done) / ROUND_LENGTH).toFixed(1)}%`;
    setText(go.label, goal ? tr('Take me there') : tr('See the report'));
    arrowBox.hidden = goalM.hidden = goal === null;
    root.dataset.card = String(game.card !== null);
    root.dataset.board = String(game.board);
    map.mark((id) => round.result(id)?.verdict, goal?.machine.id ?? null);
    card.show();
    board.show();
    setAttr(boardTool.root, 'aria-pressed', String(game.board));
    showHints();
    showCamera();
    // What a viewer who cannot see the card needs to hear of it.
    const cardId = game.card?.machine.id ?? null;
    const recorded = game.card?.recorded ?? null;
    if (cardId !== spokenCard && game.card) {
      const { check, machine } = game.card;
      say(check ? t`${tr(check.title)}. ${tr(check.todo)}` : t`${tr(machine.label)}.`);
    }
    else if (recorded && !spokenDone) say(`${t`Written down: ${tr(VERDICT_TEXT[recorded.verdict])}.`} ${goal ? t`Next: ${tr(goal.check?.title ?? goal.machine.label)}.` : tr('The round is complete.')}`);
    spokenCard = cardId;
    spokenDone = recorded !== null;
  }

  function showCamera(): void {
    const first = state.camera === 'first';
    root.dataset.camera = state.camera;
    setIcon(cameraTool.icon, first ? 'behind' : 'eye');
    const label = first ? tr('See the inspector from behind') : tr('See through their eyes');
    setAttr(cameraTool.root, 'aria-label', label);
    setAttr(cameraTool.root, 'title', `${label} (V)`);
  }

  let noted = false;
  return {
    game,
    start(stage) {
      lastMs = performance.now();
      game.start(stage);
    },
    frame() {
      const nowMs = performance.now();
      const realS = Math.max(0, (nowMs - lastMs) / 1_000);
      lastMs = nowMs;
      if (game.phase !== 'on' && game.phase !== 'coming') return;
      game.frame(Math.min(realS, 1)); // a tab left in the background walks no round
      if (game.phase !== 'on') return;
      map.follow(state);
      board.follow(state);
      setText(hall, state.zone ? tr(ZONE_NAMES[state.zone]) : tr('Between the halls'));
      const { goal } = game;
      if (goal) {
        arrow.style.transform = `rotate(${((state.goalBearingRad * 180) / Math.PI).toFixed(0)}deg)`;
        const there = state.machineId === goal.machine.id;
        setText(goalM, there || state.goalM < THERE_M ? tr('Here') : withUnit(formatNumber(state.goalM), 'm'));
      }
      go.root.disabled = goal !== null && state.auto && state.goalId === goal.machine.id;
      // The machine in reach, unless its card is open.
      const near = game.card || game.board ? null : state.machines.find((machine) => machine.id === state.machineId);
      act.root.hidden = !near;
      if (near) {
        const check = checkAt(near.id);
        setText(act.label, !check ? t`Look at: ${tr(near.label)}` : game.round.result(check.id) ? t`Check again: ${tr(check.title)}` : t`Check: ${tr(check.title)}`);
      }
      if (state.heldUp !== noted) {
        noted = state.heldUp;
        note.hidden = !noted;
        if (noted) say(note.textContent ?? '');
      }
      if (hintsLeftS > 0) {
        hintsLeftS -= realS;
        if (hintsLeftS <= 0) showHints();
      }
      if (root.dataset.camera !== state.camera) showCamera();
    },
    update(snapshot) {
      lastSnapshot = snapshot;
      game.update(snapshot);
      if (game.phase === 'on') card.update(lastSnapshot);
      setAttr(screenTool.root, 'aria-pressed', String(fullView.screen));
    },
    dispose() {
      listeners.abort();
      game.dispose();
      style.remove();
      root.remove();
    },
  };
}

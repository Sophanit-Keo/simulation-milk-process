// The board (phase 33, D41): the plant's map beside the round's checks, line by line, with what each one found. A check
// picked there is where the inspector goes. Once every check is made it is the round's report.
import { LINE_IDS, lineOfStage, type LineId, type WalkState } from '../../contracts';
import { msg, t, tr } from '../../i18n';
import { createLamp, el, onPress, setAttr, setText } from '../dom';
import { formatNumber, formatSimTime } from '../format';
import { CHECKS } from './checks';
import { createPlantMap, type PlantMap } from './plantMap';
import type { Round, RoundResult } from './round';
import { keyButton, VERDICT_LAMP, VERDICT_TEXT } from './walkCard';
import type { WalkGame } from './walkGame';

const LINE_NAMES: Readonly<Record<LineId, string>> = { uht: msg('UHT milk'), yogurt: msg('Yogurt P8'), scm: msg('Condensed milk') };

/** "12 min 5 s walked, 640 m" */
export function walkText(walkS: number, walkedM: number): string {
  const minutes = Math.floor(walkS / 60);
  const seconds = Math.floor(walkS % 60);
  const metres = formatNumber(walkedM);
  return minutes > 0 ? t`${minutes} min ${seconds} s in the plant, ${metres} m walked` : t`${seconds} s in the plant, ${metres} m walked`;
}

/** What the round has come to, in one line. */
export function roundText(round: Pick<Round, 'counts'>): string {
  const { ok, bad, wait, done, total } = round.counts();
  if (done === 0) return t`${total} checks along the three lines. Pick one to go there, or walk.`;
  const parts = [ok === 1 ? t`${ok} in its limits` : t`${ok} in their limits`, bad === 1 ? t`${bad} out of its limits` : t`${bad} out of their limits`];
  if (wait > 0) parts.push(t`${wait} not judged yet`);
  const found = parts.join(', ');
  return done === total ? t`All ${total} checks made: ${found}.` : t`${done} of ${total} checks made: ${found}.`;
}

/** What a check found, as it was written down, under its name: "Milk outlet 131.2 °C, at least 139.2 °C"; of several the first, and how many more. */
export function foundText({ found }: Pick<RoundResult, 'found'>): string {
  if (found.length === 0) return '';
  const [{ label, value, limit, verdict }] = found;
  const more = found.length > 1 ? t` · ${found.length - 1} more` : '';
  return `${label} ${value}${limit && verdict === 'bad' ? `, ${limit}` : ''}${more}`;
}

export interface WalkBoardView {
  readonly root: HTMLElement;
  readonly map: PlantMap;
  /** The game's round, goal or board has changed. */
  show(): void;
  /** Every frame while it is open. */
  follow(state: WalkState): void;
}

export function createWalkBoard(game: WalkGame, signal: AbortSignal): WalkBoardView {
  const root = el('section', 'walk-board walk-glass');
  root.dataset.testid = 'walk-board';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-labelledby', 'walk-board-title');
  root.tabIndex = -1;
  root.hidden = true;

  const title = el('h2', '', tr('The QA round'));
  title.id = 'walk-board-title';
  const summary = el('p', 'walk-sum');
  summary.dataset.testid = 'walk-sum';
  const distance = el('p', 'walk-dist');
  const again = keyButton('btn', 'walk-again', tr('New round'), null);
  onPress(again.root, () => game.newRound(), signal);
  const close = keyButton('btn', 'walk-board-close', tr('Close'), 'M');
  onPress(close.root, () => game.toggleBoard(), signal);
  const titles = el('div');
  titles.append(title, summary, distance);
  const buttons = el('div', 'walk-buttons');
  buttons.append(again.root, close.root);
  const head = el('header');
  head.append(titles, buttons);

  const map = createPlantMap('large');
  const lists = el('div', 'walk-lists');
  const rows = CHECKS.map((check, i) => {
    const row = el('button', 'walk-row');
    row.type = 'button';
    row.dataset.check = check.id;
    row.title = tr('Walk there');
    const lamp = createLamp();
    lamp.setAttribute('aria-hidden', 'true');
    lamp.removeAttribute('role');
    const verdict = el('span', 'walk-verdict');
    const found = el('span', 'walk-found');
    row.append(el('span', 'walk-no', String(i + 1)), lamp, el('span', 'walk-name', tr(check.title)), verdict, found);
    onPress(row, () => game.pick(check), signal);
    return { check, row, lamp, verdict, found };
  });
  for (const line of LINE_IDS) {
    const group = el('section', 'walk-line');
    const name = el('h3', 'eyebrow', tr(LINE_NAMES[line]));
    name.id = `walk-line-${line}`;
    group.setAttribute('aria-labelledby', name.id);
    const list = el('ol');
    for (const { check, row } of rows) {
      if (lineOfStage(check.stage) !== line) continue;
      const item = el('li');
      item.append(row);
      list.append(item);
    }
    group.append(name, list);
    lists.append(group);
  }
  const plan = el('div', 'walk-plan');
  plan.append(map.root);
  root.append(head, plan, lists);

  let open = false;
  return {
    root,
    map,
    show() {
      const { round, goal, board } = game;
      setText(summary, roundText(round));
      setText(distance, walkText(round.walkS, round.walkedM));
      again.root.hidden = round.counts().done === 0;
      for (const { check, row, lamp, verdict, found } of rows) {
        const result = round.result(check.id);
        lamp.dataset.status = result ? VERDICT_LAMP[result.verdict] : 'idle';
        setAttr(row, 'data-verdict', result?.verdict ?? null);
        setAttr(row, 'aria-current', goal?.check === check ? 'step' : null);
        setText(verdict, result ? tr(VERDICT_TEXT[result.verdict]) : '');
        setText(found, result ? foundText(result) : '');
        row.title = result ? t`${tr(VERDICT_TEXT[result.verdict])}, ${formatSimTime(result.atS)}. Walk there again` : tr('Walk there');
      }
      map.mark((id) => round.result(id)?.verdict, goal?.machine.id ?? null);
      root.hidden = !board;
      if (board && !open) root.focus({ preventScroll: true });
      open = board;
    },
    follow(state) {
      if (open) map.follow(state);
    },
  };
}

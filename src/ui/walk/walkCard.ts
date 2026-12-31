// The card beside the inspector (phase 33, D41): a check of the round with its live readings, each against its limit, why
// it matters and the button that writes it down; or, at a machine no check is made at, what it does and what it reads.
import type { Snapshot, StageInfo } from '../../contracts';
import { msg, t, tr } from '../../i18n';
import { createLamp, el, onPress, setAttr, setText } from '../dom';
import { formatSimTime, glueUnits } from '../format';
import { verdictOf, type CheckReading, type Verdict } from './checks';
import { factsOf, WALK_MACHINES } from './machines';
import type { WalkCard, WalkGame } from './walkGame';

export const VERDICT_TEXT: Readonly<Record<Verdict, string>> = { ok: msg('in its limits'), bad: msg('out of its limits'), wait: msg('not judged') };
export const VERDICT_LAMP = { ok: 'ok', bad: 'bad', wait: 'idle' } as const;

/** What a key does, for a mouse and for the keyboard: a button that names its key. */
export function keyButton(className: string, testId: string, label: string, key: string | null): { root: HTMLButtonElement; label: HTMLSpanElement } {
  const root = el('button', className);
  root.type = 'button';
  root.dataset.testid = testId;
  const text = el('span', '', label);
  root.append(text);
  if (key !== null) {
    root.append(el('kbd', '', key));
    root.setAttribute('aria-keyshortcuts', key);
  }
  return { root, label: text };
}

interface Row {
  root: HTMLElement;
  show(reading: { label: string; value: string; limit: string; lamp: 'ok' | 'warn' | 'bad' | 'idle' | null; said: string }): void;
}

/** A reading: its lamp and name on the left, the value and its limit on the right. */
function createRow(index: number): Row {
  const root = el('div', 'walk-reading');
  root.style.setProperty('--i', String(index));
  const name = el('dt');
  const lamp = createLamp();
  lamp.removeAttribute('role');
  lamp.setAttribute('aria-hidden', 'true'); // its words follow the value
  const label = el('span');
  name.append(lamp, label);
  const data = el('dd');
  const value = el('span', 'walk-value');
  const limit = el('span', 'walk-limit');
  const said = el('span', 'visually-hidden');
  data.append(value, said, limit);
  root.append(name, data);
  return {
    root,
    show(reading) {
      setText(label, reading.label);
      setText(value, reading.value);
      setText(limit, reading.limit);
      setText(said, reading.said ? `, ${reading.said}` : '');
      limit.hidden = reading.limit === '';
      lamp.hidden = reading.lamp === null;
      if (lamp.dataset.status !== (reading.lamp ?? 'idle')) lamp.dataset.status = reading.lamp ?? 'idle';
    },
  };
}

const ofReading = ({ label, value, limit, verdict }: CheckReading): Parameters<Row['show']>[0] => ({
  label,
  value,
  limit,
  lamp: verdict && VERDICT_LAMP[verdict],
  said: verdict ? tr(VERDICT_TEXT[verdict]) : '',
});

export interface WalkCardView {
  readonly root: HTMLElement;
  /** The game's card, whenever it changes. */
  show(): void;
  /** Its readings, at each HUD update. */
  update(snapshot: Snapshot): void;
}

export function createWalkCard(game: WalkGame, stages: readonly StageInfo[], signal: AbortSignal): WalkCardView {
  const root = el('section', 'walk-card walk-glass');
  root.dataset.testid = 'walk-card';
  root.setAttribute('aria-labelledby', 'walk-card-title');
  root.hidden = true;

  const eyebrow = el('p', 'eyebrow');
  const title = el('h2');
  title.id = 'walk-card-title';
  title.dataset.testid = 'walk-card-title';
  const close = el('button', 'walk-close', '×');
  close.type = 'button';
  close.dataset.testid = 'walk-card-close';
  close.setAttribute('aria-label', tr('Close the card'));
  close.title = tr('Close (Esc)');
  onPress(close, () => game.back(), signal);
  const head = el('header');
  const titles = el('div');
  titles.append(eyebrow, title);
  head.append(titles, close);

  const what = el('p', 'walk-what');
  const list = el('dl', 'walk-readings');
  list.dataset.testid = 'walk-readings';
  const why = el('p', 'walk-why');
  const more = el('details', 'walk-more');
  const body = el('div', 'walk-body');
  body.append(what, list, why, more);

  const done = el('p', 'walk-done');
  done.dataset.testid = 'walk-done';
  const doneLamp = createLamp();
  doneLamp.setAttribute('aria-hidden', 'true');
  doneLamp.removeAttribute('role');
  const doneText = el('span');
  done.append(doneLamp, doneText);
  const tip = el('p', 'walk-tip', tr('Too little to judge yet. Write it down as it is, or come back later: the keys 1 to 5 set the clock’s speed.'));
  tip.dataset.testid = 'walk-tip';
  const pass = keyButton('btn', 'walk-pass', tr('Pass the batch'), null);
  const fail = keyButton('btn', 'walk-fail', tr('Fail the batch'), null);
  onPress(pass.root, () => game.decide('pass'), signal);
  onPress(fail.root, () => game.decide('fail'), signal);
  const decision = el('div', 'walk-decide');
  decision.append(pass.root, fail.root);
  const act = keyButton('btn walk-do', 'walk-record', tr('Close'), 'E');
  onPress(act.root, () => game.act(), signal);
  const go = keyButton('btn', 'walk-next', tr('Next check'), 'G');
  onPress(go.root, () => game.goThere(), signal);
  const foot = el('footer');
  const buttons = el('div', 'walk-buttons');
  buttons.append(act.root, go.root);
  foot.append(done, tip, decision, buttons);
  root.append(head, body, foot);

  let shown: WalkCard | null = null;
  let rows: Row[] = [];
  let labels = '';
  let last: Snapshot | null = null;

  const showRows = (readings: readonly Parameters<Row['show']>[0][]): void => {
    const now = readings.map((reading) => reading.label).join('\n');
    if (now !== labels) {
      labels = now;
      rows = readings.map((_, i) => createRow(i));
      list.replaceChildren(...rows.map((row) => row.root));
      list.hidden = rows.length === 0;
    }
    readings.forEach((reading, i) => rows[i].show(reading));
  };

  /** What the foot says: the finding now, or what was written down and where to go next. */
  const showFoot = (snapshot: Snapshot, card: WalkCard): void => {
    const { check, recorded } = card;
    const before = check && !recorded ? game.round.result(check.id) : null;
    const result = recorded ?? before;
    done.hidden = !result;
    if (result) {
      doneLamp.dataset.status = VERDICT_LAMP[result.verdict];
      const at = formatSimTime(result.atS);
      const verdict = tr(VERDICT_TEXT[result.verdict]);
      setText(doneText, recorded ? t`Written down, ${at}: ${verdict}` : t`Last time, ${at}: ${verdict}`);
    }
    const batch = check?.decides?.(snapshot) ?? null;
    decision.hidden = !batch || recorded !== null;
    if (batch) {
      setText(pass.label, t`Pass batch ${batch.id}`);
      setText(fail.label, t`Fail batch ${batch.id}`);
    }
    const verdict = check && !recorded ? verdictOf(game.readings()) : null;
    tip.hidden = verdict !== 'wait';
    setText(act.label, verdict ? t`Write down: ${tr(VERDICT_TEXT[verdict])}` : tr('Close'));
    setAttr(act.root, 'data-testid', verdict ? 'walk-record' : 'walk-card-done');
    setAttr(act.root, 'data-verdict', verdict);
    act.root.classList.toggle('walk-do', verdict !== null || !game.goal);
    const { goal } = game;
    go.root.hidden = !recorded;
    go.root.classList.toggle('walk-do', recorded !== null);
    setText(go.label, goal ? t`Next: ${tr(goal.check?.title ?? goal.machine.label)}` : tr('See the report'));
  };

  return {
    root,
    show() {
      const { card } = game;
      root.hidden = card === null;
      if (card && card !== shown) {
        const info = stages.find((stage) => stage.id === card.machine.stage);
        const text = WALK_MACHINES.get(card.machine.id);
        root.dataset.machine = card.machine.id;
        setText(eyebrow, t`Stage ${card.machine.stage} · ${info ? tr(info.shortName) : ''}`);
        setText(title, tr(card.check?.title ?? card.machine.label));
        setText(what, glueUnits(tr(card.check?.todo ?? text?.text ?? '')));
        setText(why, glueUnits(tr(card.check?.why ?? '')));
        why.hidden = !card.check;
        more.hidden = !text?.note;
        more.open = false;
        more.replaceChildren();
        if (text?.note) {
          more.append(el('summary', '', tr(text.note.title)));
          for (const section of text.note.sections) more.append(el('h3', '', tr(section.heading)), el('p', '', glueUnits(tr(section.text))));
        }
        labels = '';
        list.replaceChildren();
        body.scrollTop = 0;
      }
      shown = card;
      if (card && last) this.update(last);
    },
    update(snapshot) {
      last = snapshot;
      const { card } = game;
      if (!card) return;
      if (card.check) showRows(game.readings().map(ofReading));
      else showRows(factsOf(card.machine.id, card.machine.stage, stages, snapshot).map(({ label, value, status }) => ({ label, value, limit: '', lamp: status, said: '' })));
      showFoot(snapshot, card);
    },
  };
}

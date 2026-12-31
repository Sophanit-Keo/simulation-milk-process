// The guide's card (phase 35, D47): like the words under a film it lies at the bottom of the 3D view, with the sentence that
// is said, how far the tour is, and its buttons. It only shows; guideTour.ts decides.
import { t, tr } from '../../i18n';
import { el, onPress, setAttr, setText } from '../dom';
import { createLangToggle } from '../language';
import { createIcon, setIcon, type GuideIcon } from './icons';

/** What its buttons ask for. */
export type GuideWish = 'back' | 'pause' | 'next' | 'sound' | 'follow' | 'captions' | 'stop';

export interface GuideCard {
  readonly root: HTMLElement;
  /** The camera is on its way to a stage: its name stands where the guide's words will. */
  announce(stage: number, name: string): void;
  say(stage: number, name: string, text: string): void;
  /** How far the tour is: the stop, and the share of it that is over. */
  progress(stop: number, share: number): void;
  setPaused(paused: boolean): void;
  setSound(on: boolean): void;
  /** The viewer has taken the camera: a button gives it back to the guide. */
  offerFollow(offered: boolean): void;
}

/** `guide` is their name, in the viewer's language. */
export function createGuideCard(view: HTMLElement, guide: string, stops: number, onWish: (wish: GuideWish) => void, signal: AbortSignal): GuideCard {
  const root = el('section', 'overlay overlay-guide');
  root.dataset.testid = 'guide-card';
  root.setAttribute('aria-label', t`${guide}, your guide`);

  const head = el('p', 'guide-head');
  const name = el('strong', 'guide-name', guide);
  const made = el('span', 'guide-ai', tr('AI voice'));
  made.title = t`${guide}’s voice is made by a computer (AI). It is no real person’s.`;
  const step = el('span', 'guide-step');
  step.dataset.testid = 'guide-step';
  head.append(name, made, step);

  const said = el('p', 'guide-said');
  said.dataset.testid = 'guide-said';

  const bars = el('div', 'guide-stops');
  bars.setAttribute('role', 'img');
  const fills = Array.from({ length: stops }, () => {
    const bar = el('i');
    const fill = el('b');
    bar.append(fill);
    bars.append(bar);
    return fill;
  });

  const button = (wish: GuideWish, label: string): HTMLButtonElement => {
    const node = el('button', `btn guide-${wish}`);
    node.type = 'button';
    node.dataset.testid = `guide-${wish}`;
    node.title = label;
    onPress(node, () => onWish(wish), signal);
    return node;
  };
  const iconButton = (wish: GuideWish, icon: GuideIcon, label: string, key?: string): { node: HTMLButtonElement; drawing: SVGSVGElement } => {
    const node = button(wish, key ? `${label} (${key})` : label);
    node.classList.add('guide-icon');
    node.setAttribute('aria-label', label);
    const drawing = createIcon(icon);
    node.append(drawing);
    return { node, drawing };
  };
  const wordButton = (wish: GuideWish, word: string, label: string): HTMLButtonElement => {
    const node = button(wish, label);
    node.textContent = word;
    return node;
  };
  const back = iconButton('back', 'back', tr('Hear this stage again, or go back to the one before'), '←');
  const pause = iconButton('pause', 'pause', t`Pause ${guide}`, 'P');
  const next = iconButton('next', 'next', tr('Go on to the next stage'), '→');
  const sound = iconButton('sound', 'sound', t`${guide}’s voice`);
  const follow = wordButton('follow', t`Back to ${guide}`, t`Turn the camera back to ${guide}`);
  follow.hidden = true;
  const lang = createLangToggle(signal, 'guide-lang');
  lang.className = 'btn guide-lang';
  const captions = wordButton('captions', tr('Captions only'), t`Go on without ${guide}: two lines of text at each stage`);
  const stop = wordButton('stop', tr('Stop tour'), tr('Stop the tour and stay at this stage'));
  const row = el('div', 'guide-buttons');
  row.append(back.node, pause.node, next.node, sound.node, lang, follow, el('span', 'guide-gap'), captions, stop);
  root.append(head, said, bars, row);
  view.append(root);

  let shownStop = -1;
  return {
    root,
    announce(stage, stageName) {
      setText(step, t`Stage ${stage}`);
      setText(said, stageName);
      said.classList.add('guide-title');
    },
    say(stage, stageName, text) {
      setText(step, t`Stage ${stage} · ${stageName}`);
      setText(said, text);
      said.classList.remove('guide-title');
    },
    progress(at, share) {
      if (at !== shownStop) {
        shownStop = at;
        bars.setAttribute('aria-label', t`Stop ${at + 1} of ${stops}`);
        fills.forEach((fill, index) => (fill.style.transform = `scaleX(${index < at ? 1 : 0})`));
      }
      const fill = fills[at];
      if (fill) fill.style.transform = `scaleX(${Math.min(1, share).toFixed(3)})`;
    },
    setPaused(paused) {
      const label = paused ? t`Let ${guide} go on` : t`Pause ${guide}`;
      setIcon(pause.drawing, paused ? 'play' : 'pause');
      setAttr(pause.node, 'aria-label', label);
      setAttr(pause.node, 'title', `${label} (P)`);
    },
    setSound(on) {
      setIcon(sound.drawing, on ? 'sound' : 'silent');
      setAttr(sound.node, 'aria-pressed', String(on));
      setAttr(sound.node, 'title', on ? t`Turn ${guide}’s voice off` : t`Turn ${guide}’s voice on`);
      setAttr(said, 'aria-live', on ? 'off' : 'polite'); // the voice says it, or else the screen reader
    },
    offerFollow(offered) {
      if (follow.hidden === offered) follow.hidden = !offered;
    },
  };
}

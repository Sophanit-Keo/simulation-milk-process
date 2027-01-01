// The start screen (phase 36, D50): what the app opens with, over the plant, which runs behind it. First it asks for the
// language, in Khmer and English side by side. Then it asks for the tour in that language: who leads it, Vina or Dara, and
// which line it goes through. "Start the tour" is for that one; "Look around alone", or Escape, goes to the plant. What
// follows from the answers is opening.ts's.
import { GUIDE_IDS, LINE_IDS, lineOfStage, STAGE_IDS, type GuideId, type LineId } from '../../contracts';
import { msg, t, tr, watchLang, type Lang } from '../../i18n';
import { el } from '../dom';
import { chosenGuide, GUIDE_NAMES } from '../guideChoice';
import { chooseLang, createLangToggle, LANG_NAMES } from '../language';
import { createLineIcon } from './icons';

export interface PickedTour {
  guide: GuideId;
  line: LineId;
}

export interface StartScreenOptions {
  /** The viewer starts a tour. Called in the press itself, while the browser still lets it fill the screen and make a sound. */
  onStart(tour: PickedTour): void;
  /** The viewer goes to the plant without one. */
  onAlone(): void;
}

export interface StartScreen {
  /** Asks for the language, and then for the tour. */
  askLanguage(): void;
  /** Asks for the tour, with a line picked; `again` when one has just ended. */
  askTour(line: LineId, again?: boolean): void;
}

const NAMES: Readonly<Record<LineId, string>> = { uht: msg('UHT milk'), yogurt: msg('Yogurt'), scm: msg('Condensed milk') };
/** How long each line's tour takes, as the tours' buttons say it too (tours.ts). */
export const TOUR_MINUTES: Readonly<Record<LineId, string>> = { uht: '4–5', yogurt: '3', scm: '3' };
/** Said in both languages at once, for the viewer has not picked one yet: Khmer first. */
const IN_BOTH: readonly { lang: Lang; plant: string; hello: string; ask: string }[] = [
  { lang: 'km', plant: 'រោងចក្រទឹកដោះគោ UHT', hello: 'ជម្រាបសួរ!', ask: 'សូមជ្រើសរើសភាសា' },
  { lang: 'en', plant: 'UHT milk plant', hello: 'Hello!', ask: 'Choose your language' },
];

const picture = (name: string, className: string, width: number, height: number): HTMLImageElement => {
  const image = el('img', className);
  Object.assign(image, { width, height, alt: '', decoding: 'async', src: `images/guide/${name}.webp` });
  return image;
};

export function createStartScreen({ onStart, onAlone }: StartScreenOptions): StartScreen {
  let dialog: HTMLDialogElement | null = null;
  /** What the open dialog asks for; null while it is closed. */
  let step: 'language' | 'tour' | null = null;
  let again = false;
  const picked: PickedTour = { guide: chosenGuide(), line: LINE_IDS[0] };

  /** One phrase in both languages, each marked as its own. */
  const inBoth = (what: 'plant' | 'hello' | 'ask'): HTMLElement[] =>
    IN_BOTH.map((each) => {
      const phrase = el('span', '', each[what]);
      phrase.lang = each.lang;
      return phrase;
    });
  const title = (...inside: (Node | string)[]): HTMLHeadingElement => {
    const heading = el('h2', 'start-title');
    heading.id = 'start-title';
    heading.tabIndex = -1; // a screen reader begins here, and nothing looks picked already
    heading.append(...inside);
    return heading;
  };

  const drawLanguage = (): HTMLElement[] => {
    const hello = el('p', 'start-hello');
    hello.append(...inBoth('hello'));
    const figure = el('div', 'start-figure');
    const vina = picture('vina-hello', 'start-vina', 600, 720);
    vina.fetchPriority = 'high';
    figure.append(vina, hello);

    const plant = el('p', 'eyebrow start-plant');
    plant.append(...inBoth('plant'));
    const choices = el('div', 'start-langs');
    const buttons = IN_BOTH.map(({ lang }) => {
      const button = el('button', 'btn start-lang', LANG_NAMES[lang]);
      button.type = 'button';
      button.lang = lang;
      button.dataset.testid = `start-lang-${lang}`;
      button.addEventListener('click', () => {
        for (const each of buttons) each.disabled = true;
        button.dataset.busy = 'true'; // seen once the Khmer texts take longer than a moment to come (start.css)
        void chooseLang(lang).then(() => {
          if (step === 'language') show('tour');
        });
      });
      return button;
    });
    choices.append(...buttons);
    const words = el('div', 'start-words');
    words.append(plant, title(...inBoth('ask')), choices);
    return [figure, words];
  };

  const pick = <T extends GuideId | LineId>(name: 'guide' | 'line', value: T, chosen: boolean, onPick: (value: T) => void, ...inside: Element[]): HTMLElement => {
    const card = el('label', `start-pick start-pick-${name}`);
    const radio = el('input');
    Object.assign(radio, { type: 'radio', name, value, checked: chosen });
    radio.dataset.testid = `start-${name}-${value}`;
    radio.addEventListener('change', () => onPick(value));
    card.append(radio, ...inside);
    return card;
  };
  const group = (name: 'guide' | 'line', label: string, cards: HTMLElement[]): HTMLElement => {
    const set = el('fieldset', `start-group start-${name}s`);
    const row = el('div', 'start-picks');
    row.append(...cards);
    set.append(el('legend', 'eyebrow', label), row);
    return set;
  };
  const drawTour = (signal: AbortSignal): HTMLElement[] => {
    const form = el('form', 'start-form');
    const head = el('header', 'start-head');
    const names = el('div');
    names.append(el('p', 'eyebrow', tr('UHT milk plant')), title(again ? tr('Where to next?') : tr('Choose your tour')));
    head.append(names, createLangToggle(signal, 'start-lang'));

    const guides = GUIDE_IDS.map((id) =>
      pick('guide', id, id === picked.guide, (guide) => (picked.guide = guide), picture(id, 'start-face', 288, 288), el('span', 'start-name', tr(GUIDE_NAMES[id]))),
    );
    const lines = LINE_IDS.map((id) => {
      const stages = STAGE_IDS.filter((stage) => lineOfStage(stage) === id);
      const says = el('span', 'start-says');
      says.append(el('span', 'start-name', tr(NAMES[id])), el('span', 'start-long', t`Stages ${stages[0]} to ${stages[stages.length - 1]}`), el('span', 'start-long', t`about ${TOUR_MINUTES[id]} min`));
      return pick('line', id, id === picked.line, (line) => (picked.line = line), createLineIcon(id), says);
    });

    const foot = el('footer', 'start-foot');
    const go = el('button', 'btn start-go', tr('Start the tour'));
    go.type = 'submit';
    go.dataset.testid = 'start-go';
    const alone = el('button', 'btn start-alone', tr('Look around alone'));
    alone.type = 'button';
    alone.dataset.testid = 'start-alone';
    alone.addEventListener('click', () => dialog?.close());
    foot.append(go, alone, el('p', 'start-note', tr('The tour opens in full screen, with sound.')));

    form.append(head, group('guide', tr('Your guide'), guides), group('line', tr('The line to visit'), lines), foot);
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const own = dialog;
      step = null; // so that its closing is not taken for "alone"
      own?.close();
      onStart({ ...picked });
    });
    return [form];
  };

  /** What the buttons of the step on screen listen by. */
  let drawn = new AbortController();
  const draw = (): void => {
    if (!dialog || step === null) return;
    drawn.abort();
    drawn = new AbortController();
    dialog.dataset.step = step;
    dialog.replaceChildren(...(step === 'language' ? drawLanguage() : drawTour(drawn.signal)));
  };
  const show = (next: 'language' | 'tour'): void => {
    step = next;
    if (!dialog) {
      dialog = el('dialog', 'start card');
      dialog.dataset.testid = 'start';
      dialog.setAttribute('aria-labelledby', 'start-title');
      dialog.addEventListener('close', () => {
        drawn.abort();
        dialog?.remove();
        dialog = null;
        const alone = step !== null; // by its button, or by Escape
        step = null;
        if (alone) onAlone();
      });
      document.body.append(dialog);
    }
    draw();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    dialog.querySelector<HTMLElement>('#start-title')?.focus();
  };

  // Its own language button turns it into the other language, and what is picked stays so.
  watchLang(() => {
    if (step !== 'tour') return;
    draw();
    dialog?.querySelector<HTMLElement>('#start-title')?.focus();
  });

  return {
    askLanguage: () => show('language'),
    askTour(line, after = false) {
      picked.guide = chosenGuide();
      picked.line = line;
      again = after;
      show('tour');
    },
  };
}

// The app's two languages (phase 34, D42): English, in which it is written, and Khmer.
//
// English is the source. A text stands in the code or in src/data as it always did; its Khmer stands beside it in
// src/i18n/km/*.json, as "English": "Khmer", one file for each part of the screen, so a reader of Khmer can read both
// side by side and correct one line without touching the code. The Khmer comes in a chunk of its own the first time it
// is asked for (src/ui/language.ts loads it); until then, and where a text has no Khmer, the English shows.
//
// Four ways to show a text:
// - t`Stopped: ${why}` for a text with values in it. Its Khmer is looked up as "Stopped: {0}" and may put the values
//   in another order. In English it is the plain template.
// - tr(text) for a whole text that is known by the time it is shown: a constant, a stage's name, a data file's line.
// - msg('Production') marks a constant that is made before the language is known, so that tests/i18n finds it. It gives
//   the English back; tr() translates it where it is shown.
// - trSim(text) for what the model writes (the event log, its reasons): the numbers are in it already, so it is matched
//   against the patterns of km/sim.json. The model itself stays in English and knows nothing of this.
//
// This module touches no DOM and loads nothing itself, so what runs headless can use it (the Factory board's model):
// src/ui/language.ts holds the viewer's choice and the page's lang attribute.
import { createSimTranslator, type SimTranslator } from './simText';
import { fill, parsePieces, type Piece } from './template';

export type Lang = 'en' | 'km';

export const LANGS: readonly Lang[] = ['en', 'km'];

/** "English": "Khmer", with {0}, {1} … where the values go. */
export type Texts = Readonly<Record<string, string>>;

/** What a language's chunk brings (src/i18n/km/index.ts). */
export interface LangTexts {
  /** What the code and src/data show. */
  texts: Texts;
  /** What the model writes: its event log, its reasons. */
  simTexts: Texts;
  /** The About text, in the Markdown of src/data/about.md. */
  about: string;
}

/** Fetches a language's texts. */
export type LoadTexts = () => Promise<LangTexts>;

/** What an AbortSignal is to this module. */
export interface Stop {
  readonly aborted: boolean;
  addEventListener(type: 'abort', listener: () => void, options: { once: true }): void;
}

interface Loaded {
  texts: ReadonlyMap<string, string>;
  sim: SimTranslator;
  about: string;
}

let lang: Lang = 'en';
/** The language shown, or null for English, which needs no texts. */
let shown: Loaded | null = null;
let khmer: Loaded | null = null;
/** The last language asked for: a slower load of an earlier one must not win. */
let asked = 0;
/** Each t`…` in the code, looked up once per language. Null where the text has no Khmer. */
let templates = new WeakMap<TemplateStringsArray, readonly Piece[] | null>();
const watchers = new Set<() => void>();
let onMissing: ((text: string) => void) | null = null;

export function currentLang(): Lang {
  return lang;
}

/** Shows `next` from now on: gets its texts by `load` if need be, then calls everyone who watches (watchLang). Rejects if they cannot be had. */
export async function setLang(next: Lang, load: LoadTexts): Promise<void> {
  const call = ++asked;
  if (next === 'km' && khmer === null) {
    const { about, simTexts, texts } = await load();
    khmer ??= { texts: new Map(Object.entries(texts)), sim: createSimTranslator(simTexts, missing), about };
  }
  if (call !== asked || next === lang) return;
  lang = next;
  shown = next === 'km' ? khmer : null;
  templates = new WeakMap();
  for (const watcher of [...watchers]) watcher();
}

/** Calls `onChange` each time the language has changed, until `signal` aborts. In the order they came. */
export function watchLang(onChange: () => void, signal?: Stop): void {
  if (signal?.aborted) return;
  watchers.add(onChange);
  signal?.addEventListener('abort', () => void watchers.delete(onChange), { once: true });
}

/** Told of every text that has no Khmer when it is shown; for the tests. */
export function watchMissing(handler: ((text: string) => void) | null): void {
  onMissing = handler;
}

function missing(text: string): void {
  onMissing?.(text);
}

/** A text with values in it: t`Batch ${id} released`. */
export function t(strings: TemplateStringsArray, ...values: readonly (string | number)[]): string {
  const pieces = shown === null ? null : lookUp(strings, shown.texts);
  if (pieces !== null) return fill(pieces, values);
  let text = strings[0] ?? '';
  for (let i = 0; i < values.length; i += 1) text += String(values[i]) + (strings[i + 1] ?? '');
  return text;
}

function lookUp(strings: TemplateStringsArray, texts: ReadonlyMap<string, string>): readonly Piece[] | null {
  const known = templates.get(strings);
  if (known !== undefined) return known;
  const key = strings.reduce((text, part, i) => `${text}{${i - 1}}${part}`);
  const own = texts.get(key);
  const pieces = own === undefined ? null : parsePieces(own);
  templates.set(strings, pieces);
  if (pieces === null) missing(key);
  return pieces;
}

/** A whole text, in the viewer's language. */
export function tr(text: string): string {
  if (shown === null || text === '') return text;
  const own = shown.texts.get(text);
  if (own === undefined) missing(text);
  return own ?? text;
}

/** Marks a constant for translation, and gives it back as it is: tr() translates it where it is shown. */
export function msg<T extends string>(text: T): T {
  return text;
}

/** A message the model wrote, its numbers in it, in the viewer's language. */
export function trSim(text: string): string {
  return shown === null || text === '' ? text : shown.sim(text);
}

/** `text` as it stands inside a sentence. Khmer has no capitals, and must not have the Latin ones of its terms taken. */
export function inSentence(text: string): string {
  return lang === 'en' ? text.toLowerCase() : text;
}

/** The About text in the viewer's language; `english` is src/data/about.md. */
export function aboutText(english: string): string {
  return shown === null ? english : shown.about;
}

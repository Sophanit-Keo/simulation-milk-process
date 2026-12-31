// The Khmer texts as they lie in src/i18n/km, for the tests, and what makes a text Khmer (phase 34, D42).
import { readdirSync, readFileSync } from 'node:fs';
import { currentLang, setLang } from '../../src/i18n';
import { placesOf } from '../../src/i18n/template';

const FOLDER = new URL('../../src/i18n/km/', import.meta.url);

/** The texts of one file, in its order. A key written twice stands twice here, where JSON.parse would drop the first. */
export function entriesOf(file: string): [english: string, khmer: string][] {
  const source = readFileSync(new URL(file, FOLDER), 'utf8');
  const string = '"(?:\\\\.|[^"\\\\])*"';
  return [...source.matchAll(new RegExp(`(${string}):\\s*(${string})`, 'g'))].map(([, english, khmer]) => [JSON.parse(english) as string, JSON.parse(khmer) as string]);
}

export const SIM_FILE = 'sim.json';

/** The files of what the code and src/data show: each a part of the screen. */
export const SCREEN_FILES: readonly string[] = readdirSync(FOLDER).filter((file) => file.endsWith('.json') && file !== SIM_FILE);

/** Khmer, or English again, as the app shows them. */
export const showKhmer = (): Promise<void> => setLang('km', () => import('../../src/i18n/km'));
export const showEnglish = (): Promise<void> => setLang('en', () => Promise.reject(new Error('English needs no texts')));

export const inKhmer = (): boolean => currentLang() === 'km';

export const hasKhmer = (text: string): boolean => /[\u1780-\u17d3]/.test(text);

const GLOSSARY = readFileSync(new URL('../../plan/khmer-glossary.md', import.meta.url), 'utf8');
/** The glossary's part on the technical words: a table's row has them on the left and, on the right, the Khmer they had. */
const TECHNICAL_PART = /^## Technical words that stay in English\n[\s\S]*?(?=^## )/m.exec(GLOSSARY)?.[0] ?? '';
const rowsOf = (part: string): [left: string[], right: string[]][] =>
  [...part.matchAll(/^\| ([^|]+) \| ([^|]+) \|$/gm)].filter(([, , right = '']) => hasKhmer(right)).map(([, left = '', right = '']) => [left.split(', '), right.split(', ')]);

/** The technical words that stay in English inside a Khmer sentence (D42), as the glossary lists them. */
export const TECHNICAL_WORDS: readonly string[] = rowsOf(TECHNICAL_PART).flatMap(([words]) => words);

/** The words that are in Khmer, as the glossary lists them. */
export const KHMER_WORDS: readonly string[] = rowsOf(GLOSSARY.replace(TECHNICAL_PART, '')).flatMap(([, words]) => words);

const literal = (text: string): string => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const whole = (pattern: string, flags: string): RegExp => new RegExp(`(?<![A-Za-z-])(?:${pattern})(?![A-Za-z-])`, flags);
/** The longest first: "Flash cooler" before "Cooler". */
const longestFirst = [...TECHNICAL_WORDS].sort((a, b) => b.length - a.length);
const TECHNICAL = whole(longestFirst.map(literal).join('|'), 'g');

/** The other Latin words that Khmer keeps: the trade's abbreviations, names, units and keys. */
const KEPT = new Set(
  [
    'UHT CIP SIP AIC QA CCP HEPA OEE SSCC ATP RLU SNF SCM RPE UV-C pH NaOH HNO WebGL AI',
    'Elmar Angelus Let Report Streptococcus thermophilus Lactobacillus bulgaricus lactoglobulin',
    'bar Pa kg mg mm cm m ml mL kW kWh kJ rpm mS dH',
    'Esc Escape Space Shift Enter',
  ].flatMap((words) => words.split(' ')),
);

/**
 * The words of a Khmer text that are English left behind: neither on the glossary's list nor kept as they are. Two
 * letters or more: a tank's "A" and "L/h" are nobody's English.
 */
export const englishIn = (text: string): string[] => (text.replace(TECHNICAL, ' ').match(/[A-Za-z]+(?:-[A-Za-z]+)*/g) ?? []).filter((word) => word.length > 1 && !KEPT.has(word));

/** What else the English calls one of them: by a shorter name, by its verb. */
const ALSO: Readonly<Record<string, string>> = {
  'Aseptic tank': 'sterile tank',
  'ATP swab': 'swabs?',
  'Blast chiller': 'chiller',
  'Buffer tank': 'buffer',
  'Chart recorder': 'recorder',
  Changeover: 'changing over',
  Conveyor: 'belts?',
  'Cooling jacket': 'jacket(?:s|ed)?',
  Crystallization: 'crystallizing',
  'Crystallizing tank': 'crystallizers?',
  Deaeration: 'deaerated',
  denature: 'denatured',
  'Divert valve': 'flow-diversion valve',
  Fermentation: 'ferment(?:s|ing)',
  Homogenization: 'homogenize[sd]',
  'Mix tank': 'mixing tank',
  'Reject flap': 'flap',
  Rework: 'reworked',
  'Sealing head': 'seal heads?',
  'Set yogurt': 'set mix',
  Simulation: 'sim',
  Standardization: 'standardize[sd]',
  'Steam injector': 'injector',
};

/** Everyday English that looks like one of them: a verb, a comparison, a hose that sucks. In Khmer it is Khmer. */
const EVERYDAY = new RegExp(
  [
    '\\b(?:nothing|plant|mix|still|valve|must|which|itself) diverts?\\b',
    '\\ba vacuum\\b|\\bvacuum head\\b',
    '\\bstrokes? (?:down|into)\\b',
    '\\bseams 6 cans\\b|\\bLast seam teardown\\b',
    '\\bcooler(?=,? (?:than|mix|more|the)\\b)',
    '\\bthe set yogurt gently\\b',
    '\\b(?:sterilizing|viscosity) effects?\\b',
    '\\ba lot of\\b',
  ].join('|'),
  'gi',
);

/** "Set" and "Stirred" alone name a kind of yogurt only in a product's name: elsewhere they are plain verbs. */
const NAMED = longestFirst.filter((word) => word !== 'Set' && word !== 'Stirred');
const ENGLISH_OF = new Map(NAMED.map((word) => [word, whole([literal(word).replaceAll(' ', '[ -]') + '(?:e?s)?', ALSO[word] ?? []].flat().join('|'), 'gi')]));

/** The technical words that an English text names and its Khmer does not say. */
export function technicalLost(english: string, khmer: string): string[] {
  let left = english.replace(EVERYDAY, ' ');
  return NAMED.filter((word) => {
    const before = left;
    // A longer name takes its words with it: "Flash cooler" is not a "Cooler" too.
    left = left.replace(ENGLISH_OF.get(word) ?? /$^/, ' ');
    return left !== before && !whole(literal(word), 'i').test(khmer);
  });
}

/** A Latin word that touches a Khmer one. Khmer leaves no space between its own words, but beside a Latin one it does. */
export const touches = (khmer: string): boolean => /[\u1780-\u17d3][A-Za-z]|[A-Za-z][\u1780-\u17d3]/.test(khmer);

/** The numbers written in a text, but not its places, in order of size: "0.05", "1,652". */
export const numbersIn = (text: string): string[] => (text.replace(/\{\d+\}/g, ' ').match(/\d+(?:[.,]\d+)*/g) ?? []).sort();

/**
 * What a reader of Khmer would stumble over, whatever the words say: a zero-width space (browsers break Khmer lines by
 * their own dictionary), two spaces, a Latin word that touches a Khmer one, a sign without its letter, a Khmer digit
 * among the Latin ones, a missing end.
 */
export function flaws(english: string, khmer: string): string[] {
  const found: string[] = [];
  if (/[\u200b-\u200f\u2060\ufeff]/.test(khmer)) found.push('an invisible character');
  if (/ {2}/.test(khmer)) found.push('two spaces');
  if (touches(khmer)) found.push('no space between a Khmer word and a Latin one');
  if ((khmer.match(/[A-Za-z]\{\d+\}|\{\d+\}[A-Za-z]/g) ?? []).some((piece) => !english.includes(piece))) found.push('no space between a Latin word and a value');
  if (/(?:^|[^\u1780-\u17d3])[\u17b6-\u17d3]/.test(khmer)) found.push('a sign without its letter');
  if (/\u17d2(?![\u1780-\u17b3])/.test(khmer)) found.push('a subscript sign without its letter');
  if (/([\u17b6-\u17d1\u17d3])\1/.test(khmer)) found.push('a sign written twice');
  if (/\u17c1\u17b8/.test(khmer) || /\u17c1\u17b6/.test(khmer)) found.push('a vowel written as two');
  if (/[\u17e0-\u17e9]/.test(khmer)) found.push('a Khmer digit: the numbers beside it are Latin');
  if (/[.!?]$/.test(english) && !/[។!?…]$/.test(khmer)) found.push('no full stop');
  if (/\s$/.test(english) !== /\s$/.test(khmer)) found.push('a space at its end more or less');
  return found;
}

export const samePlaces = (english: string, khmer: string): boolean => placesOf(english).join() === placesOf(khmer).join();

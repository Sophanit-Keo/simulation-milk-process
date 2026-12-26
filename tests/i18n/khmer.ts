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

/**
 * The Latin words that Khmer keeps: the trade's abbreviations, names, units, keys, and the few terms that stand in
 * brackets after their Khmer. Any other one in a Khmer text is English that was left behind.
 */
const KEPT = new Set(
  [
    'UHT CIP SIP AIC QA CCP HEPA OEE SSCC ATP RLU SNF SCM RPE UV-C pH NaOH HNO WebGL',
    'Elmar Angelus Flash Let Report Streptococcus thermophilus Lactobacillus bulgaricus',
    'bar Pa kg mg mm cm m ml mL kW kWh kJ rpm mS dH',
    'Esc Escape Space Shift Enter',
    'yeast chuck denatured lactoglobulin',
  ].flatMap((words) => words.split(' ')),
);

/** The words of a Khmer text that are still English. Two letters or more: a tank's "A" and "L/h" are nobody's English. */
export const englishIn = (text: string): string[] => (text.match(/[A-Za-z]+(?:-[A-Za-z]+)*/g) ?? []).filter((word) => word.length > 1 && !KEPT.has(word));

/** The numbers written in a text, but not its places, in order of size: "0.05", "1,652". */
export const numbersIn = (text: string): string[] => (text.replace(/\{\d+\}/g, ' ').match(/\d+(?:[.,]\d+)*/g) ?? []).sort();

/**
 * What a reader of Khmer would stumble over, whatever the words say: a zero-width space (browsers break Khmer lines by
 * their own dictionary), two spaces, a sign without its letter, a Khmer digit among the Latin ones, a missing end.
 */
export function flaws(english: string, khmer: string): string[] {
  const found: string[] = [];
  if (/[\u200b-\u200f\u2060\ufeff]/.test(khmer)) found.push('an invisible character');
  if (/ {2}/.test(khmer)) found.push('two spaces');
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

// What the model writes, in another language (phase 34, D42). The model puts its numbers and names into a message as it
// writes it: "Filler A stopped: jam at the folding station". km/sim.json holds the message as its code has it, with a
// place for each value: "Filler {0} stopped: {1}". Here each of those becomes a pattern; the message is matched, and what
// stood in its places goes into the Khmer, translated in its turn where it is words ("jam at the folding station").
import { fill, parsePieces, type Piece } from './template';

export type SimTranslator = (text: string) => string;

interface Pattern {
  match: RegExp;
  /** Which value each group of `match` holds: a text may name its places in any order. */
  places: readonly number[];
  own: readonly Piece[];
}

/** Messages already translated, kept until there are this many: a long run writes new numbers all the time. */
const KEPT = 1000;

/** Two small letters in a row: words, which want Khmer. Not a batch's number, a tank's letter, "1,234" or "OEE". */
const WORDS = /[a-z]{2}/;
/** One will do for a pattern to fit: "6 h". */
const MAY_FIT = /[a-z]/;

const escape = (words: string): string => words.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function toPattern(key: string, own: string): Pattern {
  const pieces = parsePieces(key);
  return {
    match: new RegExp(`^${pieces.map((piece) => (typeof piece === 'number' ? '(.*?)' : escape(piece))).join('')}$`),
    places: pieces.filter((piece): piece is number => typeof piece === 'number'),
    own: parsePieces(own),
  };
}

/** How much of a key is words: the more, the surer a match. */
const wordsIn = (key: string): number => parsePieces(key).reduce<number>((sum, piece) => sum + (typeof piece === 'string' ? piece.length : 0), 0);

export function createSimTranslator(texts: Readonly<Record<string, string>>, onMissing: (text: string) => void): SimTranslator {
  const whole = new Map<string, string>();
  const patterns: Pattern[] = [];
  const keys = Object.keys(texts).sort((a, b) => wordsIn(b) - wordsIn(a));
  for (const key of keys) {
    const own = texts[key] ?? key;
    if (/\{\d+\}/.test(key)) patterns.push(toPattern(key, own));
    else whole.set(key, own);
  }
  const done = new Map<string, string>();

  const matched = (text: string): string | null => {
    for (const { match, places, own } of patterns) {
      const found = match.exec(text);
      if (!found) continue;
      // A value the Khmer leaves out is not looked up: the "s" of "3 pallets", "its" or "their".
      const values: string[] = [];
      places.forEach((place, i) => (values[place] = own.includes(place) ? translate(found[i + 1] ?? '') : ''));
      return fill(own, values);
    }
    return null;
  };

  const translate: SimTranslator = (text) => {
    const own = whole.get(text) ?? done.get(text);
    if (own !== undefined) return own;
    if (!MAY_FIT.test(text)) return text;
    const made = matched(text);
    if (made === null && WORDS.test(text)) onMissing(text);
    if (done.size >= KEPT) done.clear();
    done.set(text, made ?? text);
    return made ?? text;
  };
  return translate;
}

// The Khmer of the app (phase 34, D42): every English text on screen has it, none is left over from a text that is gone,
// its values and numbers are the English's, and it is Khmer. simMessages.test.ts holds the model's messages to the same.
//
// A test here fails after an English text has changed: put the new English on the left in its file under src/i18n/km, and
// its Khmer on the right. plan/khmer-glossary.md has the words the Khmer uses.
import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { parseMarkdown, type Block, type TextRun } from '../../src/ui/markdown';
import { stubTheme } from '../scene/browserStubs';
import { englishIn, entriesOf, flaws, hasKhmer, numbersIn, samePlaces, SCREEN_FILES, SIM_FILE } from './khmer';
import { allTexts, hasWords } from './sourceTexts';

stubTheme();
const shown = allTexts();
afterAll(() => vi.unstubAllGlobals());

const files = SCREEN_FILES.map((file) => ({ file, entries: entriesOf(file) }));
const entries = files.flatMap(({ file, entries: all }) => all.map(([english, khmer]) => ({ file, english, khmer })));
const khmerOf = new Map(entries.map(({ english, khmer }) => [english, khmer]));
const readText = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

describe('the Khmer texts', () => {
  it('reads every place that the English stands in', () => {
    const from = (start: string): number => shown.filter(({ at }) => at.startsWith(start)).length;
    for (const place of ['src/ui/', 'src/scene/', 'src/factory/', 'src/data/stages.json', 'src/data/machineNotes.json', 'src/data/walkMachines.json', 'src/data/yogurtFlow.json', 'src/data/scmFlow.json', 'src/data/scenarios.json', 'src/contracts', 'index.html', 'factory.html']) {
      expect(from(place), place).toBeGreaterThan(0);
    }
    expect(new Set(shown.map(({ text }) => text)).size).toBeGreaterThan(1_500);
  });

  it('cover every English text on screen', () => {
    const missing = shown.filter(({ text }) => !khmerOf.has(text)).map(({ text, at }) => `${at}: ${text}`);
    expect([...new Set(missing)]).toEqual([]);
  });

  it('hold none that the app no longer shows', () => {
    const english = new Set(shown.map(({ text }) => text));
    expect(entries.filter((entry) => !english.has(entry.english)).map((entry) => `${entry.file}: ${entry.english}`)).toEqual([]);
  });

  it('give each English text one Khmer, in one file', () => {
    const seen = new Map<string, string>();
    const twice: string[] = [];
    for (const { file, english } of entries) {
      if (seen.has(english)) twice.push(`${seen.get(english)} and ${file}: ${english}`);
      seen.set(english, file);
    }
    expect(twice).toEqual([]);
  });

  it.each(files)('$file: each value has its place, and each number is the one in the English', ({ entries: all }) => {
    expect(all.filter(([english, khmer]) => !samePlaces(english, khmer))).toEqual([]);
    expect(all.filter(([english, khmer]) => numbersIn(english).join(' ') !== numbersIn(khmer).join(' '))).toEqual([]);
  });

  it.each(files)('$file: every text with words in it is Khmer, with no English left in it', ({ entries: all }) => {
    // A unit reads the same in both: "L/h", "mm".
    const same = all.filter(([english, khmer]) => english !== khmer);
    expect(same.filter(([, khmer]) => hasWords(khmer.replace(/\{\d+\}/g, '')) && !hasKhmer(khmer))).toEqual([]);
    expect(all.map(([, khmer]) => ({ khmer, english: englishIn(khmer) })).filter(({ english }) => english.length > 0)).toEqual([]);
  });

  it.each(files)('$file: is written cleanly', ({ entries: all }) => {
    expect(all.map(([english, khmer]) => ({ khmer, flaws: flaws(english, khmer) })).filter((each) => each.flaws.length > 0)).toEqual([]);
  });

  it('are written as people write them: the fixed terms of the glossary, each in one spelling', () => {
    // Spellings that crept in once and were put right, and the other way to write a word used here.
    const wrong = ['ធ្នើ(?!រ)', 'ស្ប៉រ(?!បស់)', 'អតិសុខុមទស្សន៍', 'អាប់ដេត', 'សីតុណ្ហាភាព', 'ម្តង', 'កម្តៅ', 'ក្តៅ'];
    const found = entries.filter(({ khmer }) => wrong.some((each) => new RegExp(each).test(khmer)));
    expect(found.map(({ file, khmer }) => `${file}: ${khmer}`)).toEqual([]);
  });
});

describe('a name in quotes', () => {
  it('is the one on screen, letter for letter', () => {
    const onScreen = new Set(khmerOf.values());
    const quoted = [...entries.map(({ khmer }) => khmer), readText('src/i18n/km/about.md')].flatMap((text) => [...text.matchAll(/«([^»]+)»/g)].map(([, name]) => name ?? ''));
    expect(quoted.length).toBeGreaterThan(10);
    expect(quoted.filter((name) => !onScreen.has(name))).toEqual([]);
  });
});

describe('the glossary', () => {
  it('lists the words that the app uses', () => {
    const said = [...entries.map(({ khmer }) => khmer), ...entriesOf(SIM_FILE).map(([, khmer]) => khmer), readText('src/i18n/km/about.md')].join('\n');
    const words = [...readText('plan/khmer-glossary.md').matchAll(/^\|[^|]+\|([^|]+)\|$/gm)].flatMap(([, cell]) => (cell ?? '').split(',').map((word) => word.trim()).filter(hasKhmer));
    expect(words.length).toBeGreaterThan(200);
    expect(words.filter((word) => !said.includes(word))).toEqual([]);
  });
});

describe('before the scripts run, and without them', () => {
  it.each(['index.html', 'factory.html'])('%s says in both languages that it loads, and that it needs JavaScript', (page) => {
    const html = readText(page);
    for (const note of [/<p [^>]*loading"[^>]*>(.*?)<\/p>/, /<noscript>(.*?)<\/noscript>/]) {
      const said = note.exec(html)?.[1] ?? '';
      const [whole = '', , khmer = ''] = /<(span|p)[^>]* lang="km"[^>]*>([^<]*)<\/\1>/.exec(said) ?? [];
      expect(khmer).toSatisfy(hasKhmer);
      expect(said.replace(whole, '').replace(/<[^>]*>/g, '')).toMatch(/^[A-Z][A-Za-z ]+[.…]\s?$/);
    }
  });
});

describe('the About page in Khmer', () => {
  const read = (path: string): Block[] => parseMarkdown(readText(path));
  const english = read('src/data/about.md');
  const khmer = read('src/i18n/km/about.md');
  const partsOf = (block: Block): TextRun[][] => (block.type === 'list' ? block.items : [block.runs]);
  const kindOf = (block: Block): string => (block.type === 'heading' ? `heading ${block.level}` : block.type === 'list' ? `list of ${block.items.length}` : block.type);
  const plain = (runs: readonly TextRun[]): string => runs.map(({ text }) => text).join('');
  /** Each paragraph, heading and list item beside its Khmer. */
  const pairs = english.flatMap((block, i) => partsOf(block).map((runs, j) => ({ en: runs, km: (khmer[i] ? partsOf(khmer[i]) : [])[j] ?? [] })));

  it('has the same headings, paragraphs and lists, in the same order', () => {
    expect(khmer.map(kindOf)).toEqual(english.map(kindOf));
  });

  it('gives the same sources: every link, in its order', () => {
    const links = (blocks: readonly Block[]): (string | undefined)[] => blocks.flatMap((block) => partsOf(block).flat().filter(({ href }) => href).map(({ href }) => href));
    expect(links(khmer)).toEqual(links(english));
  });

  it('gives the same numbers', () => {
    expect(pairs.filter(({ en, km }) => numbersIn(plain(en)).join(' ') !== numbersIn(plain(km)).join(' ')).map(({ en, km }) => [plain(en), plain(km)])).toEqual([]);
  });

  it('is in Khmer throughout: only the names of sources, makers and laws are not', () => {
    // A heading or paragraph is Khmer; a source in a list may be only its English name.
    for (const [i, block] of khmer.entries()) if (block.type !== 'list') expect(hasKhmer(plain(block.runs)), plain(partsOf(english[i])[0])).toBe(true);
    expect(pairs.map(({ km }) => flaws('', plain(km))).filter((each) => each.length > 0)).toEqual([]);
  });
});

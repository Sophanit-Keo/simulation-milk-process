// The Khmer of the app (phase 34, D42): every English text on screen has it, none is left over from a text that is gone,
// its values and numbers are the English's, and it is Khmer but for the technical words, which stay in English.
// simMessages.test.ts holds the model's messages to the same.
//
// A test here fails after an English text has changed: put the new English on the left in its file under src/i18n/km, and
// its Khmer on the right. plan/khmer-glossary.md has the words the Khmer uses, and those that stay in English.
import { readFileSync } from 'node:fs';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { parseMarkdown, type Block, type TextRun } from '../../src/ui/markdown';
import { stubTheme } from '../scene/browserStubs';
import { englishIn, entriesOf, flaws, hasKhmer, KHMER_WORDS, numbersIn, samePlaces, SCREEN_FILES, SIM_FILE, technicalLost, TECHNICAL_WORDS } from './khmer';
import { allTexts } from './sourceTexts';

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
    for (const place of ['src/ui/', 'src/scene/', 'src/factory/', 'src/data/stages.json', 'src/data/machineNotes.json', 'src/data/walkMachines.json', 'src/data/guide.json', 'src/data/yogurtFlow.json', 'src/data/scmFlow.json', 'src/data/scenarios.json', 'src/contracts', 'index.html', 'factory.html']) {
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

  it.each(files)('$file: is in Khmer, with no English in it but the technical words', ({ entries: all }) => {
    expect(all.map(([, khmer]) => ({ khmer, english: englishIn(khmer) })).filter(({ english }) => english.length > 0)).toEqual([]);
  });

  it.each(files)('$file: says each technical word that its English names', ({ entries: all }) => {
    expect(all.map(([english, khmer]) => ({ english, khmer, lost: technicalLost(english, khmer) })).filter(({ lost }) => lost.length > 0)).toEqual([]);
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
  const said = [...entries.map(({ khmer }) => khmer), ...entriesOf(SIM_FILE).map(([, khmer]) => khmer), readText('src/i18n/km/about.md')].join('\n');

  it('lists the words that the app uses in Khmer', () => {
    expect(KHMER_WORDS.length).toBeGreaterThan(100);
    expect(KHMER_WORDS.filter((word) => !said.includes(word))).toEqual([]);
  });

  it('lists the technical words that the app leaves in English, each once', () => {
    expect(TECHNICAL_WORDS.length).toBeGreaterThan(150);
    expect(TECHNICAL_WORDS.filter((word, i) => TECHNICAL_WORDS.indexOf(word) !== i)).toEqual([]);
    // As it is written in the list, with its capital: "Holding tube", not "holding tube".
    expect(TECHNICAL_WORDS.filter((word) => !new RegExp(`(?<![A-Za-z-])${word}(?![A-Za-z-])`).test(said))).toEqual([]);
  });

  it('has no word in both lists', () => {
    expect(TECHNICAL_WORDS.filter(hasKhmer)).toEqual([]);
    expect(KHMER_WORDS.filter((word) => !hasKhmer(word))).toEqual([]);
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

  it('is in Khmer throughout: only the technical words and the names of sources, makers and laws are not', () => {
    // A heading or paragraph is Khmer; a source in a list may be only its English name.
    for (const [i, block] of khmer.entries()) if (block.type !== 'list') expect(hasKhmer(plain(block.runs)), plain(partsOf(english[i])[0])).toBe(true);
    expect(pairs.map(({ km }) => flaws('', plain(km))).filter((each) => each.length > 0)).toEqual([]);
  });

  it('keeps the technical words in English, and says each one that its English names', () => {
    // Without the links, which are the sources' own English names in both.
    const words = (runs: readonly TextRun[]): string => plain(runs.filter(({ href }) => !href));
    const lost = pairs.map(({ en, km }) => ({ english: words(en), khmer: words(km), lost: technicalLost(words(en), words(km)) }));
    expect(lost.filter((each) => each.lost.length > 0)).toEqual([]);
    // Two books, a paper's number, a unit that only this page has, and what a viewer adds to the page's address.
    const names = /Dairy Processing Handbook|CRC Handbook|BAT 21|psig|\?plant(?![A-Za-z])/g;
    const sources = khmer.findIndex((block) => block.type === 'heading' && plain(block.runs) === 'ប្រភពឯកសារ');
    expect(sources).toBeGreaterThan(50);
    const told = khmer.slice(0, sources).flatMap(partsOf).map((runs) => ({ khmer: words(runs), english: englishIn(words(runs).replace(names, ' ')) }));
    expect(told.filter((each) => each.english.length > 0)).toEqual([]);
  });
});

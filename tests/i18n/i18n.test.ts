// The translation itself (src/i18n, phase 34, D42), on a few texts of its own: how a text finds its Khmer, how values go
// into it, what shows when there is none, and how the language changes while the app runs.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { aboutText, currentLang, inSentence, LANGS, msg, setLang, t, tr, trSim, watchLang, watchMissing, type LangTexts } from '../../src/i18n';
import { createSimTranslator } from '../../src/i18n/simText';
import { fill, parsePieces, placesOf } from '../../src/i18n/template';

const KHMER: LangTexts = {
  texts: { Stop: 'ឈប់', 'Batch {0} of filler {1}': 'បាច់ {0} នៃម៉ាស៊ីនច្រក {1}', '{0} of {1} done': 'ក្នុងចំណោម {1} រួច {0}' },
  simTexts: { 'Filler {0} stopped: {1}': 'ម៉ាស៊ីនច្រក {0} ឈប់៖ {1}', 'a jam': 'គាំង' },
  about: '# អំពី',
};
// The module keeps the first Khmer it loads for as long as the page is open, so every test here shows the same one.
const load = vi.fn(async () => KHMER);

afterEach(async () => {
  watchMissing(null);
  await setLang('en', load);
});

const batch = (id: number, filler: string): string => t`Batch ${id} of filler ${filler}`;

describe('a text in the viewer\'s language', () => {
  it('is its own English until Khmer is asked for, and loads nothing', () => {
    expect(LANGS).toEqual(['en', 'km']);
    expect(currentLang()).toBe('en');
    expect(tr('Stop')).toBe('Stop');
    expect(batch(12, 'A')).toBe('Batch 12 of filler A');
    expect(trSim('Filler A stopped: a jam')).toBe('Filler A stopped: a jam');
    expect(aboutText('# About')).toBe('# About');
    expect(load).not.toHaveBeenCalled();
  });

  it('is Khmer after the change, and English after the change back; the texts load once', async () => {
    await setLang('km', load);
    expect(currentLang()).toBe('km');
    expect(tr('Stop')).toBe('ឈប់');
    expect(batch(12, 'A')).toBe('បាច់ 12 នៃម៉ាស៊ីនច្រក A');
    expect(trSim('Filler A stopped: a jam')).toBe('ម៉ាស៊ីនច្រក A ឈប់៖ គាំង');
    expect(aboutText('# About')).toBe('# អំពី');
    await setLang('en', load);
    expect([tr('Stop'), batch(12, 'A')]).toEqual(['Stop', 'Batch 12 of filler A']);
    await setLang('km', load);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('puts the values where the Khmer wants them', async () => {
    await setLang('km', load);
    expect(t`${3} of ${10} done`).toBe('ក្នុងចំណោម 10 រួច 3');
  });

  it('shows the English where a text has no Khmer, and says so to whoever watches', async () => {
    const missing: string[] = [];
    watchMissing((text) => missing.push(text));
    expect(tr('Untold')).toBe('Untold');
    expect(missing).toEqual([]); // in English nothing is missing
    await setLang('km', load);
    expect(tr('Untold')).toBe('Untold');
    expect(t`Tank ${2} untold`).toBe('Tank 2 untold');
    expect(trSim('The model says a new thing')).toBe('The model says a new thing');
    expect(missing).toEqual(['Untold', 'Tank {0} untold', 'The model says a new thing']);
    expect(tr('')).toBe('');
    expect(missing).toHaveLength(3);
  });

  it('marks a constant without changing it', async () => {
    await setLang('km', load);
    expect(msg('Stop')).toBe('Stop');
  });

  it('is in small letters inside an English sentence only: Khmer has none, and UHT must stay UHT', async () => {
    expect(inSentence('Lye')).toBe('lye');
    await setLang('km', load);
    expect(inSentence('ប្រព័ន្ធ UHT')).toBe('ប្រព័ន្ធ UHT');
  });
});

describe('a change of the language', () => {
  it('is told to those who watch, in the order they came, once it shows, until they stop', async () => {
    const heard: string[] = [];
    const stop = new AbortController();
    watchLang(() => heard.push(`first ${currentLang()}`), stop.signal);
    watchLang(() => heard.push(`second ${tr('Stop')}`), stop.signal);
    await setLang('km', load);
    expect(heard).toEqual(['first km', 'second ឈប់']);
    await setLang('km', load);
    expect(heard).toHaveLength(2); // no change
    stop.abort();
    await setLang('en', load);
    expect(heard).toHaveLength(2);
    watchLang(() => heard.push('late'), stop.signal);
    await setLang('km', load);
    expect(heard).toHaveLength(2);
  });

  it('goes to the language asked for last, however long the texts of an earlier one take', async () => {
    await Promise.all([setLang('km', load), setLang('en', load), setLang('km', load)]);
    expect(currentLang()).toBe('km');
    vi.resetModules();
    const fresh = await import('../../src/i18n');
    let arrive = (_texts: LangTexts): void => {};
    const slow = fresh.setLang('km', () => new Promise((resolve) => (arrive = resolve)));
    await fresh.setLang('en', load);
    arrive(KHMER);
    await slow;
    expect(fresh.currentLang()).toBe('en');
    expect(fresh.tr('Stop')).toBe('Stop');
  });

  it('leaves the page as it is when the texts cannot be had', async () => {
    vi.resetModules();
    const fresh = await import('../../src/i18n');
    await expect(fresh.setLang('km', () => Promise.reject(new Error('offline')))).rejects.toThrow('offline');
    expect(fresh.currentLang()).toBe('en');
    expect(fresh.tr('Stop')).toBe('Stop');
    // And the next try may do better.
    await fresh.setLang('km', async () => KHMER);
    expect(fresh.tr('Stop')).toBe('ឈប់');
  });
});

describe('a text with places for values', () => {
  it('is read as words and places, and filled in', () => {
    expect(parsePieces('Batch {0} of {12}: {0}')).toEqual(['Batch ', 0, ' of ', 12, ': ', 0]);
    expect(parsePieces('none')).toEqual(['none']);
    expect(parsePieces('{0}')).toEqual([0]);
    expect(placesOf('{2} and {0}, {2}')).toEqual([0, 2]);
    expect(fill(parsePieces('{1} of {0}'), [7, 'x'])).toBe('x of 7');
    expect(fill(parsePieces('{0}{3}'), ['a'])).toBe('a');
  });
});

describe('a message of the model', () => {
  const make = (texts: Record<string, string>, missing: string[] = []): ((text: string) => string) => createSimTranslator(texts, (text) => missing.push(text));

  it('is matched against its pattern, and what stands in its places is translated in its turn', () => {
    const translate = make({ 'Line stopped: {0}': 'ខ្សែឈប់៖ {0}', 'the {0} is empty, {1} left': '{0} ទទេ នៅសល់ {1}', 'cup magazine': 'កន្លែងផ្ទុកកែវ' });
    expect(translate('Line stopped: the cup magazine is empty, 12 left')).toBe('ខ្សែឈប់៖ កន្លែងផ្ទុកកែវ ទទេ នៅសល់ 12');
  });

  it('takes the pattern with the most words, whatever the order they are written in', () => {
    const texts = { '{0}: {1}': '{0}៖ {1}', 'Batch {0}: {1} blocked': 'បាច់ {0}៖ ហាមចេញ {1}', Batch: 'បាច់' };
    expect(make(texts)('Batch 3: 12 blocked')).toBe('បាច់ 3៖ ហាមចេញ 12');
    expect(make(Object.fromEntries(Object.entries(texts).reverse()))('Batch 3: 12 blocked')).toBe('បាច់ 3៖ ហាមចេញ 12');
  });

  it('leaves numbers, codes and names alone, and reads "6 h" as words', () => {
    const missing: string[] = [];
    const translate = make({ '{0} h': '{0} ម៉ោង' }, missing);
    expect(['12', '1,234', 'A', 'OEE', 'P8-008-1', '4.5 %', ''].map(translate)).toEqual(['12', '1,234', 'A', 'OEE', 'P8-008-1', '4.5 %', '']);
    expect(translate('6 h')).toBe('6 ម៉ោង');
    expect(translate('5 g')).toBe('5 g');
    expect(missing).toEqual([]);
  });

  it('does not look up a value that the Khmer leaves out', () => {
    const missing: string[] = [];
    const translate = make({ '{0} batch{1} on hold until {2} end': 'ឃាត់ទុក {0} បាច់' }, missing);
    expect(translate('3 batches on hold until they end')).toBe('ឃាត់ទុក 3 បាច់');
    expect(missing).toEqual([]);
  });

  it('may take its values in another order, and a sign of the pattern for itself', () => {
    const translate = make({ '{0} of {1} (day {2}) + more?': 'ថ្ងៃទី {2}៖ {1} / {0}' });
    expect(translate('4 of 9 (day 8) + more?')).toBe('ថ្ងៃទី 8៖ 9 / 4');
    expect(translate('4 of 9 (day 8)  more')).toBe('4 of 9 (day 8)  more');
  });

  it('shows the English of what it does not know, and says so once', () => {
    const missing: string[] = [];
    const translate = make({}, missing);
    expect([translate('A new thing'), translate('A new thing')]).toEqual(['A new thing', 'A new thing']);
    expect(missing).toEqual(['A new thing']);
  });

  it('goes on after thousands of different messages', () => {
    const translate = make({ 'Batch {0}': 'បាច់ {0}' });
    for (let i = 0; i < 2_500; i += 1) expect(translate(`Batch ${i}`)).toBe(`បាច់ ${i}`);
    expect(translate('Batch 1')).toBe('បាច់ 1');
  });
});

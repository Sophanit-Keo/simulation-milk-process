// Khmer where the page itself needs care (phase 34, D43): the inline script that chooses the language before any text
// shows, the texts that stand in the pages in both, the Let Report link's length limit, and the Factory board's texts
// split into spans by where their numbers stand.
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { LogEntry, ScenarioRunSnapshot } from '../../src/contracts';
import { fillerSegments, numberSegments, outputText, readoutSegments, stateSegments, summaryText, valueSegments, type Segment } from '../../src/factory/board';
import type { FactoryView, LineView, UhtView } from '../../src/factory/types';
import { t, trSim } from '../../src/i18n';
import { createSim } from '../../src/sim';
import { formatDuration, formatSimTime } from '../../src/ui/format';
import { LET_REPORT, LET_REPORT_DESC_MAX, letReportDesc, letReportHref } from '../../src/ui/letReport';
import { SCENARIO_MENU } from '../../src/ui/scenarioMenu';
import { copyConfig } from '../helpers/plantConfig';
import { englishIn, hasKhmer, showEnglish, showKhmer } from './khmer';

// The board brings the language button (src/ui/language.ts), which keeps <html lang> in step with the language shown.
const documentElement = { lang: 'en' };
vi.stubGlobal('document', { documentElement });
afterAll(() => vi.unstubAllGlobals());

const PAGES = ['index.html', 'factory.html'] as const;
const source = (path: string): string => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');

describe.each(PAGES)('the language %s opens in', (page) => {
  const script = [...source(page).matchAll(/<script>([\s\S]*?)<\/script>/g)].map(([, code]) => code ?? '').find((code) => code.includes('lang=')) ?? '';

  /** Runs the page's inline script as the browser would, with this address, choice kept and browser language. */
  function opened(search: string, kept: string | null, browser: string | undefined, blocked = false): string {
    const documentElement = { lang: 'en' };
    const localStorage = {
      getItem(key: string): string | null {
        if (blocked) throw new Error('storage is blocked');
        return key === 'simulation-milk-process:lang' ? kept : null;
      },
    };
    new Function('document', 'location', 'localStorage', 'navigator', script)({ documentElement }, { search }, localStorage, { language: browser });
    return documentElement.lang;
  }

  it('is the one the address names, whatever else says otherwise', () => {
    expect(opened('?lang=km', 'en', 'en-GB')).toBe('km');
    expect(opened('?lang=en', 'km', 'km-KH')).toBe('en');
    expect(opened('?debug&lang=km', null, 'en')).toBe('km');
    expect(opened('?lang=km&stage=4', null, 'en')).toBe('km');
    expect(opened('?lang=km', null, 'en', true)).toBe('km');
  });

  it('is else the viewer\'s last choice, else the browser\'s own where that is Khmer, else English', () => {
    expect(opened('', 'km', 'en-US')).toBe('km');
    expect(opened('', 'en', 'km-KH')).toBe('en');
    expect(opened('', null, 'km')).toBe('km');
    expect(opened('', null, 'km-KH')).toBe('km');
    expect(opened('', null, 'fr-FR')).toBe('en');
    expect(opened('', null, undefined)).toBe('en');
    expect(opened('', null, 'km-KH', true)).toBe('km');
  });

  it('is English for a language the app does not have', () => {
    expect(opened('?lang=fr', null, 'en')).toBe('en');
    expect(opened('?language=km', null, 'en')).toBe('en');
    expect(opened('?lang=kmx', null, 'en')).toBe('en');
    expect(opened('', 'xx', 'en')).toBe('en');
  });

  it('is kept under the key that the language button writes', () => {
    expect(source('src/ui/language.ts')).toContain("LANG_KEY = 'simulation-milk-process:lang'");
    expect(script).toContain("'simulation-milk-process:lang'");
  });
});

describe('the report to Let Report in Khmer', () => {
  beforeAll(showKhmer);
  afterAll(showEnglish);

  const started = 7 * 86_400 + 6 * 3_600;
  const runOf = (id: (typeof SCENARIO_MENU)[number]['id'], variant: ScenarioRunSnapshot['variant'], log: LogEntry[]): ScenarioRunSnapshot => ({ run: 2, id, variant, startedS: started, endedS: null, following: true, summary: '', log });

  it('is described in Khmer, under the names that Let Report itself uses', () => {
    const run = runOf('uhtTempDrop', null, [{ timeS: started, kind: 'warn', message: 'Steam supply dips: the UHT outlet falls toward 135.5 °C', scenario: 'uhtTempDrop' }]);
    const desc = letReportDesc(run);
    expect(hasKhmer(desc)).toBe(true);
    expect(englishIn(desc)).toEqual([]);
    expect(desc).toContain('135.5 °C');
    const link = new URLSearchParams(letReportHref(run)?.split('#new?')[1]);
    expect([link.get('cat'), link.get('sev'), link.get('ptype')]).toEqual(['temperature', '2', 'UHT milk']);
    expect(link.get('desc')).toBe(desc);
  });

  it(`never passes ${LET_REPORT_DESC_MAX} characters, and never cuts a letter from its signs`, () => {
    // Each scenario's own log, many times over, with more and more before it: the cut falls at another letter each time.
    let cut = 0;
    for (const { id, variant } of SCENARIO_MENU.filter((item) => LET_REPORT[item.id])) {
      const sim = createSim(copyConfig());
      sim.dispatch({ type: 'setSpeed', speed: 1_000 });
      // Some need the plant in a state of its own first: a tank filling, a batch on hold.
      for (let i = 0; i < 1_000 && sim.snapshot().scenarios.unavailable[id]; i += 1) sim.step(0.05);
      sim.dispatch({ type: 'triggerScenario', id, variant });
      for (let i = 0; i < 400; i += 1) sim.step(0.05);
      const own = sim.snapshot().scenarios.runs.flatMap((run) => run.log);
      expect(own.length, id).toBeGreaterThan(0);
      const log = Array.from({ length: 12 }, () => own).flat();
      const happened = log.map((entry) => `${formatSimTime(entry.timeS)} ${trSim(entry.message)}`).join('; ');
      for (let shift = 0; shift < 60; shift += 1) {
        const pad: LogEntry = { timeS: started, kind: 'info', message: 'x'.repeat(shift) };
        const desc = letReportDesc(runOf(id, variant ?? null, [pad, ...log]));
        expect(desc.length).toBeLessThanOrEqual(LET_REPORT_DESC_MAX);
        expect(desc.endsWith('…')).toBe(true);
        // What follows where the text ends must be a new letter, not a sign of the one before it.
        const end = desc.slice(-31, -1);
        const at = happened.indexOf(end);
        expect(at, end).toBeGreaterThanOrEqual(0);
        expect(end).not.toMatch(/\u17d2$/);
        expect(happened.slice(at + end.length)).not.toMatch(/^[\u17b4-\u17d3]/);
        cut += 1;
      }
    }
    expect(cut).toBeGreaterThan(500);
  });
});

describe('the Factory board in Khmer', () => {
  beforeAll(showKhmer);
  afterAll(showEnglish);

  it('has the page say that it is Khmer, for its letters and for screen readers', () => {
    expect(documentElement.lang).toBe('km');
  });

  const line = { filler: 'TBA/19', packsPerH: 7_500, packMl: 100, qty: 4_200, target: 10_000, status: 'running' } as LineView;
  const joined = (segments: readonly Segment[]): string => segments.map(([, text]) => text).join('');
  const numbers = (segments: readonly Segment[]): string[] => segments.filter(([name]) => name.startsWith('fb-num')).map(([, text]) => text);

  it('sets the numbers of a readout apart, wherever Khmer puts them', () => {
    const output = readoutSegments(outputText(line));
    expect(output).toEqual([['fb-k', 'ផលិតបាន '], ['fb-num', '4,200'], ['fb-of', ' / '], ['fb-num fb-num-of', '10,000']]);
    const state = t`Producing · ${'5,550'} of ${'8,000'} L/h`;
    expect(stateSegments(state)).toEqual([['fb-state-word', 'កំពុងផលិត'], ['fb-sep', ' · '], ['fb-num', '5,550'], ['fb-of', ' / '], ['fb-num fb-num-of', '8,000'], ['fb-unit', ' L/h']]);
    expect(stateSegments(t`CIP · ${'12 min'} left`).map(([name]) => name)).toContain('fb-num');
  });

  it('splits its texts and loses none of their words', () => {
    const view = { uhts: [{ lines: [line], drawLph: 750, capacityLph: 8_000 } as unknown as UhtView], unassigned: [{ ...line, status: 'idle' }] } as unknown as FactoryView;
    const summary = summaryText(view);
    expect(summary).toBe('ខ្សែ 1 / 2 កំពុងដំណើរការ · 750 / 8,000 L/h');
    expect(joined(numberSegments(summary))).toBe(summary);
    expect(numbers(numberSegments(summary))).toEqual(['1', '2', '750', '8,000']);
    const clock = formatDuration(2 * 3_600 + 5 * 60);
    const running = t`running for ${clock}`;
    expect(valueSegments(running, clock)).toEqual([['fb-k', 'ដំណើរការបាន '], ['fb-num', clock]]);
    expect(fillerSegments(line)).toEqual([['fb-chip', 'TBA/19'], ['fb-sep', ' · '], ['fb-spec', '7,500 ប្រអប់/ម៉ោង · 100 ml']]);
  });
});

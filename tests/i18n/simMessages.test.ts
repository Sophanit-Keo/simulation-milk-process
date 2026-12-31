// The model's messages in Khmer (phase 34, D42): every string of src/sim that a person may read has its Khmer in
// km/sim.json, and what the model writes as it runs, with its numbers and names in it, finds that Khmer.
import { describe, expect, it } from 'vitest';
import { dayToS, hToS, SETPOINT_RANGES, type Command, type SetpointKey, type Sim, type Snapshot } from '../../src/contracts';
import simTexts from '../../src/i18n/km/sim.json';
import { createSimTranslator } from '../../src/i18n/simText';
import { placesOf } from '../../src/i18n/template';
import { createSim } from '../../src/sim';
import { SCENARIO_MENU } from '../../src/ui/scenarioMenu';
import { copyConfig } from '../helpers/plantConfig';
import { englishIn, entriesOf, flaws, numbersIn, SIM_FILE, technicalLost, touches } from './khmer';
import { MADE_TEXTS, modelTexts } from './simTexts';

const entries = entriesOf(SIM_FILE);
const keys = entries.map(([english]) => english);

/** Places that Khmer leaves out: it has no plural "s", no "is or are", and here no "batch or batches" or "its or their". */
const LEFT_OUT: Readonly<Record<string, readonly number[]>> = {
  '{0} pallet{1}': [1],
  '{0} late truck{1} arrive together': [1],
  'Demand spike called off: {0} extra truck{1} cancelled': [1],
  'At {0} bar the fat globules stay about {1} µm, too big to stay mixed (under {2} µm they do): cream will rise in the packs, a creaming risk of {3}%. The {4} filling now, {5}, {6} made from that milk.': [6],
  'Milk filled from now on is safe again. The {0} filled during the deviation stay under investigation until {1} incubation ends.': [0, 1],
  'Milk homogenized from now on is fine. The {0} filled meanwhile get a sensory check for a cream layer when {1} incubation ends.': [0, 1],
};

describe('the Khmer of the model\'s messages', () => {
  const written = modelTexts();

  it('covers every string of src/sim that a person may read', () => {
    expect(written.length).toBeGreaterThan(250);
    const known = new Set(keys);
    expect(written.filter(({ text }) => !known.has(text)).map(({ text, at }) => `${at}: ${text}`)).toEqual([]);
  });

  it('holds none that the model no longer writes, and each once', () => {
    const english = new Set([...written.map(({ text }) => text), ...MADE_TEXTS]);
    expect(keys.filter((key) => !english.has(key))).toEqual([]);
    expect(keys.filter((key, i) => keys.indexOf(key) !== i)).toEqual([]);
  });

  it('keeps each value and number, and is written cleanly', () => {
    const left = Object.fromEntries(
      entries.map(([english, khmer]) => [english, placesOf(english).filter((place) => !placesOf(khmer).includes(place))] as const).filter(([, places]) => places.length > 0),
    );
    expect(left).toEqual(LEFT_OUT);
    expect(entries.filter(([english, khmer]) => placesOf(khmer).some((place) => !placesOf(english).includes(place)))).toEqual([]);
    expect(entries.filter(([english, khmer]) => numbersIn(english).join(' ') !== numbersIn(khmer).join(' '))).toEqual([]);
    expect(entries.map(([english, khmer]) => ({ khmer, flaws: flaws(english, khmer), english: englishIn(khmer) })).filter((each) => each.flaws.length + each.english.length > 0)).toEqual([]);
  });

  it('keeps the technical words in English, and says each one that its English names', () => {
    expect(entries.map(([english, khmer]) => ({ english, khmer, lost: technicalLost(english, khmer) })).filter(({ lost }) => lost.length > 0)).toEqual([]);
  });

  it('is found for each message with values of its own in it, whatever other message looks like it', () => {
    const translate = createSimTranslator(simTexts, (text) => expect.fail(`no Khmer for "${text}"`));
    const wrong = entries.flatMap(([english, khmer]) => {
      const values = ['7', 'B', '1,234', '56', '8.9'];
      const put = (text: string): string => text.replace(/\{(\d+)\}/g, (_, place: string) => values[Number(place)] ?? '');
      const shown = translate(put(english));
      return shown === put(khmer) ? [] : [{ english: put(english), khmer: put(khmer), shown }];
    });
    expect(wrong).toEqual([]);
  });
});

describe('the model runs in Khmer', () => {
  /** Runs a plant at ×10,000 for `days`, doing `each` as every new hour begins, and gives all it wrote. */
  function written(days: number, each: (hour: number) => readonly Command[]): Set<string> {
    const sim: Sim = createSim(copyConfig());
    const texts = new Set<string>();
    const read = ({ log, scenarios: { runs, unavailable } }: Snapshot): void => {
      for (const entry of [...log, ...runs.flatMap((run) => run.log)]) for (const text of [entry.message, entry.why]) if (text) texts.add(text);
      for (const text of [...runs.map(({ summary }) => summary), ...Object.values(unavailable)]) texts.add(text);
    };
    sim.dispatch({ type: 'setSpeed', speed: 10_000 });
    const opened = sim.snapshot().timeS;
    let hour = -1;
    for (let now = sim.snapshot(); now.timeS - opened < dayToS(days); now = sim.snapshot()) {
      read(now);
      while (hour < Math.floor((now.timeS - opened) / hToS(1))) for (const command of each((hour += 1))) sim.dispatch(command);
      sim.step(0.05);
    }
    return texts;
  }

  const scenario = (n: number): Command[] => SCENARIO_MENU.slice(n, n + 1).map(({ id, variant }) => ({ type: 'triggerScenario', id, variant }));
  const setpoint = (key: SetpointKey, value: number): Command => ({ type: 'setSetpoint', key, value });

  function expectKhmer(texts: ReadonlySet<string>): void {
    const missing: string[] = [];
    const translate = createSimTranslator(simTexts, (text) => missing.push(text));
    const shown = [...texts].map((text) => ({ text, khmer: translate(text) }));
    expect(missing).toEqual([]);
    expect(shown.filter(({ khmer }) => englishIn(khmer).length > 0 || touches(khmer))).toEqual([]);
    expect(shown.map(({ text, khmer }) => ({ text, khmer, lost: technicalLost(text, khmer) })).filter(({ lost }) => lost.length > 0)).toEqual([]);
    const numbers = (text: string): string => (text.match(/\d+(?:[.,:]\d+)*/g) ?? []).sort().join(' ');
    expect(shown.filter(({ text, khmer }) => numbers(text) !== numbers(khmer))).toEqual([]);
  }

  it('with each fault scenario to its end, a week and more after the first', () => {
    // One every 12 h: what a filter or a homogenizer did is judged seven days later.
    const texts = written(10, (hour) => (hour % 12 === 1 ? scenario(Math.floor(hour / 12)) : []));
    expect(texts.size).toBeGreaterThan(400);
    expect([...texts].some((text) => /failed the sensory check: a cream layer/.test(text))).toBe(true);
    expectKhmer(texts);
  });

  it('with scenarios put right halfway, set points moved past their limits, and the QA lab\'s own verdicts', () => {
    const texts = written(2, (hour) => {
      const n = Math.floor(hour / 4);
      if (hour % 4 === 1) return scenario(n);
      if (hour % 4 === 2) return [{ type: 'resetScenarios' }];
      if (hour === 0) return (Object.keys(SETPOINT_RANGES) as (keyof typeof SETPOINT_RANGES)[]).flatMap((key) => [setpoint(key, SETPOINT_RANGES[key].max + 1), setpoint(key, SETPOINT_RANGES[key].min)]);
      if (hour === 8) return [setpoint('uhtSetpointC', 140), setpoint('yogurtHeatC', 92), setpoint('scmSolidsPct', 76), setpoint('scmRateCansPerH', 18_000), setpoint('fillerRatePacksPerH', 7_000)];
      if (hour === 12) return [{ type: 'setQaResult', batchId: 25, result: 'pass' }, { type: 'setQaResult', batchId: 26, result: 'fail' }, { type: 'setQaResult', batchId: 1, result: 'pass' }, { type: 'setYogurtProduct', product: 'plainSet' }];
      return [];
    });
    for (const some of [/set point \d/, /is outside/, /^QA passed batch 25/, /failed a QA sample/, /^QA result for batch 1 not applied/, /called off|restored/i, /makes plain set yogurt/]) {
      expect([...texts].some((text) => some.test(text)), String(some)).toBe(true);
    }
    expectKhmer(texts);
  });
});

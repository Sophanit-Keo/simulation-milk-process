// The QA round's checks (phase 33, D41) against the live sim: a plant that runs as it should fails none of them over a
// day, every fault scenario and every set point moved out of its limits fails the checks it should and no other.
import { describe, expect, it } from 'vitest';
import { hToS, STAGE_IDS, type Command, type ScenarioId, type ScenarioVariant, type Sim, type Snapshot } from '../../../src/contracts';
import { createSim } from '../../../src/sim';
import { CHECKS, checkAt, checkOf, checksOfStage, limitText, meanFillG, verdictOf, type CheckReading, type Verdict } from '../../../src/ui/walk/checks';
import { copyConfig, plantConfig } from '../../helpers/plantConfig';

const { qa } = plantConfig;

function start(...commands: Command[]): Sim {
  const sim = createSim(copyConfig());
  sim.dispatch({ type: 'setSpeed', speed: 10_000 });
  for (const command of commands) sim.dispatch(command);
  return sim;
}

/** Runs for `hours`, showing the snapshot about every 100 s of plant time: a divert lasts 3 minutes. */
function run(sim: Sim, hours: number, each: (snapshot: Snapshot) => void = () => {}): void {
  const endS = sim.snapshot().timeS + hToS(hours);
  while (sim.snapshot().timeS < endS) {
    sim.step(0.01);
    each(sim.snapshot());
  }
}

/** The checks that were out of their limits at any time in `hours`. */
function failing(sim: Sim, hours: number): string[] {
  const failed = new Set<string>();
  run(sim, hours, (snapshot) => {
    for (const check of CHECKS) if (verdictOf(check.read(snapshot)) === 'bad') failed.add(check.id);
  });
  return CHECKS.map((check) => check.id).filter((id) => failed.has(id));
}

const read = (id: string, snapshot: Snapshot): CheckReading[] => {
  const check = checkOf(id);
  if (!check) throw new Error(`no check ${id}`);
  return check.read(snapshot);
};
const reading = (id: string, label: string, snapshot: Snapshot): CheckReading => {
  const found = read(id, snapshot).find((one) => one.label === label);
  if (!found) throw new Error(`${id} reads no "${label}"`);
  return found;
};

describe('the round', () => {
  it('has a check at every stage, in the order the milk takes', () => {
    expect([...new Set(CHECKS.map((check) => check.stage))]).toEqual([...STAGE_IDS]);
    for (const stage of STAGE_IDS) expect(checksOfStage(stage).length).toBeGreaterThan(0);
  });

  it('names each check once, and never two at one machine', () => {
    expect(new Set(CHECKS.map((check) => check.id)).size).toBe(CHECKS.length);
    expect(new Set(CHECKS.map((check) => check.machine)).size).toBe(CHECKS.length);
    for (const check of CHECKS) expect(checkAt(check.machine)).toBe(check);
    expect(checkAt('separator')).toBeUndefined();
  });

  it('says what to do and why it matters, short enough for a card', () => {
    for (const check of CHECKS) {
      expect(check.title.length, check.id).toBeLessThanOrEqual(26);
      expect(check.todo, check.id).toMatch(/[.?]$/);
      expect(check.todo.length, check.id).toBeLessThanOrEqual(110);
      expect(check.why, check.id).toMatch(/\.$/);
      expect(check.why.length, check.id).toBeGreaterThan(80);
      expect(check.why.length, check.id).toBeLessThanOrEqual(260);
    }
  });

  it('takes a product in the hand for a check on a product: milk, packs, cups and cans', () => {
    const taken = new Set(CHECKS.map((check) => check.sample));
    for (const sample of ['bottle', 'pack', 'cup', 'can', null]) expect(taken).toContain(sample);
  });
});

describe('a verdict', () => {
  const one = (verdict: Verdict | null): CheckReading => ({ label: 'x', value: '1', limit: '', verdict });

  it('is out of limits if one reading is, within them if one could be judged, and open otherwise', () => {
    expect(verdictOf([one('ok'), one('bad'), one('wait')])).toBe('bad');
    expect(verdictOf([one('ok'), one('wait'), one(null)])).toBe('ok');
    expect(verdictOf([one('wait'), one(null)])).toBe('wait');
    expect(verdictOf([])).toBe('wait');
  });

  it('writes a limit with no more decimals than it needs', () => {
    expect(limitText({ max: 6 }, { unit: '°C', decimals: 1 })).toBe('at most 6 °C');
    expect(limitText({ min: 120.5, max: 135 }, { unit: 'g', decimals: 1 })).toBe('120.5–135 g');
    expect(limitText({ min: 15 }, { unit: 'Pa', decimals: 1, sign: '+' })).toBe('at least +15 Pa');
    expect(limitText({ under: 10 }, { unit: 'RLU', decimals: 1 })).toBe('under 10 RLU');
    expect(limitText({ over: 139.2 }, { unit: '°C', decimals: 1 })).toBe('over 139.2 °C');
    expect(limitText({}, { unit: 'g', decimals: 1 })).toBe('');
  });

  it('judges a value as it is shown: 6.04 °C reads 6.0 and passes "at most 6 °C", 6.05 does not', () => {
    const snapshot = structuredClone(start().snapshot());
    snapshot.stages[1].values.siloTempC = 6.04;
    expect(read('raw-milk', snapshot)[0]).toMatchObject({ value: '6.0 °C', limit: 'at most 6 °C', verdict: 'ok' });
    snapshot.stages[1].values.siloTempC = 6.06;
    expect(read('raw-milk', snapshot)[0]).toMatchObject({ value: '6.1 °C', verdict: 'bad' });
    snapshot.stages[1].values.siloTempC = Number.NaN;
    expect(read('raw-milk', snapshot)[0]).toMatchObject({ value: '—', verdict: 'wait' });
  });
});

describe('a plant that runs as it should', () => {
  it('fails no check over a day, and every check can be judged at some time in it', () => {
    const sim = start();
    const judged = new Set<string>();
    const failed: string[] = [];
    run(sim, 26, (snapshot) => {
      for (const check of CHECKS) {
        const readings = check.read(snapshot);
        const verdict = verdictOf(readings);
        if (verdict === 'ok') judged.add(check.id);
        if (verdict === 'bad') failed.push(`${check.id} at ${snapshot.timeS}: ${JSON.stringify(readings)}`);
        for (const one of readings) expect(one.value, `${check.id}, ${one.label}`).not.toMatch(/NaN|undefined|null|Infinity/);
      }
    });
    expect(failed).toEqual([]);
    expect(CHECKS.map((check) => check.id).filter((id) => !judged.has(id))).toEqual([]);
  });

  it('is read before it has made anything, too: what cannot be judged yet says so', () => {
    const snapshot = createSim(copyConfig()).snapshot();
    for (const id of ['pack-seal', 'pallet-label', 'cup-weight', 'can-weight']) expect(verdictOf(read(id, snapshot)), id).toBe('wait');
    expect(read('pack-seal', snapshot)[0]).toMatchObject({ value: '0 packs made', limit: 'at most 0.5 %' });
    for (const id of ['raw-milk', 'uht', 'sterile-air', 'fefo', 'ferment', 'sugar-ratio', 'can-seam']) expect(verdictOf(read(id, snapshot)), id).toBe('ok');
  });

  it('reads a snapshot from before the yogurt and the condensed milk lines', () => {
    const older = structuredClone(createSim(copyConfig()).snapshot()) as Partial<Snapshot>;
    delete older.yogurt;
    delete older.scm;
    for (const check of CHECKS) expect(() => check.read(older as Snapshot), check.id).not.toThrow();
    expect(verdictOf(read('sugar-ratio', older as Snapshot))).toBe('wait');
  });
});

describe('a fault', () => {
  // How long after the opening it strikes: the yogurt's heat treatment stands until there is a tank to fill.
  it.each<[ScenarioId, number, number, string[]]>([
    ['uhtTempDrop', 0, 3, ['uht']],
    ['sterileAirFilterFailure', 0, 1.5, ['sterile-air', 'quarantine']],
    ['homogenizerPressureLoss', 0, 1, ['globules', 'quarantine']],
    ['failedIncubation', 0, 9, ['lab']],
    ['yogurtHeatUnderTemp', 3.5, 1, ['yogurt-heat']],
    ['yogurtSlowFermentation', 0, 10, ['ferment']],
    ['yogurtSealDrift', 0, 3, ['cup-seal']],
    ['yogurtHepaLoss', 0, 1, ['clean-room']],
    ['yogurtColdRoomExcursion', 0, 4, ['cold-room']],
  ])('%s, %s h after the opening, shows within %s h at %s and nowhere else', (id, after, hours, checks) => {
    const sim = start();
    run(sim, after);
    sim.dispatch({ type: 'triggerScenario', id });
    expect(failing(sim, hours)).toEqual(checks);
  });

  it.each<[ScenarioId, ScenarioVariant | undefined]>([
    ['fillerBreakdown', undefined],
    ['demandSpikeOrLateTruck', 'demandSpike'],
    ['demandSpikeOrLateTruck', 'lateTrucks'],
  ])('%s (%s) spoils no product, and fails no check in the day after it', (id, variant) => {
    const sim = start({ type: 'triggerScenario', id, variant });
    const failed = failing(sim, 24);
    expect(sim.snapshot().scenarios.runs.map((one) => one.id)).toEqual([id]); // it did strike
    expect(failed).toEqual([]);
  });

  it('that has the UHT plant cleaned leaves its milk unjudged until some runs again', () => {
    const sim = start({ type: 'triggerScenario', id: 'uhtTempDrop' });
    while (sim.snapshot().liquid.uhtMode !== 'cip') sim.step(0.001);
    run(sim, 0.2);
    for (const id of ['preheat', 'globules', 'uht', 'cooler']) {
      const readings = read(id, sim.snapshot());
      expect(verdictOf(readings), id).toBe('wait');
      expect(readings[0], id).toMatchObject({ label: 'UHT plant', value: expect.stringMatching(/^Cleaning/) });
      expect(readings.filter((one) => one.label === 'UHT plant'), id).toHaveLength(1);
    }
  });

  it('that breaks a filler down leaves its packs to be judged by what they were, and says that it stands', () => {
    const sim = start();
    run(sim, 1);
    sim.dispatch({ type: 'triggerScenario', id: 'fillerBreakdown' });
    sim.step(0.001);
    const readings = read('pack-seal', sim.snapshot());
    expect(verdictOf(readings)).toBe('ok');
    expect(readings.filter((one) => one.verdict === 'wait').map((one) => one.value)).toEqual([expect.stringMatching(/^Broken down/)]);
  });
});

describe('a set point out of its limits', () => {
  it.each<[string, Command, number, string[]]>([
    ['the UHT temperature at 135 °C', { type: 'setSetpoint', key: 'uhtSetpointC', value: 135 }, 1, ['uht']],
    ['the homogenizer at 100 bar', { type: 'setSetpoint', key: 'homogenizerStage1Bar', value: 100 }, 1, ['globules']],
    ['the yogurt heat at 82 °C', { type: 'setSetpoint', key: 'yogurtHeatC', value: 82 }, 12, ['yogurt-heat']],
    ['the fermentation at 45 °C', { type: 'setSetpoint', key: 'fermentTempC', value: 45 }, 1, ['ferment']],
    ['the condensed milk at 72.5% solids', { type: 'setSetpoint', key: 'scmSolidsPct', value: 72.5 }, 2, ['sugar-ratio']],
    ['the condensed milk at 75.5% solids', { type: 'setSetpoint', key: 'scmSolidsPct', value: 75.5 }, 2, ['sugar-ratio']],
    ['the lactose seed at 0.02%', { type: 'setSetpoint', key: 'scmSeedPct', value: 0.02 }, 12, ['seeding', 'crystals']],
  ])('%s fails its check and no other', (_what, command, hours, checks) => {
    expect(failing(start(command), hours)).toEqual(checks);
  });
});

describe('what each check tells apart', () => {
  it('takes no notice of a light can the checkweigher threw out, but of a light average', () => {
    const snapshot = structuredClone(createSim(copyConfig()).snapshot());
    const { canning } = snapshot.scm;
    canning.fillHistogram.counts = canning.fillHistogram.counts.map((_, i) => (i === 0 ? qa.fillsJudgedFrom : 0));
    canning.filler.lastFillG = 371.2;
    canning.filler.meanFillG = 398;
    expect(reading('can-weight', 'Last can', snapshot)).toMatchObject({ value: '371.2 g · thrown out', verdict: null });
    expect(verdictOf(read('can-weight', snapshot))).toBe('ok');
    canning.filler.meanFillG = 396.9;
    expect(reading('can-weight', 'Average of the batch', snapshot)).toMatchObject({ value: '396.9 g', limit: 'at least 397 g', verdict: 'bad' });
  });

  it('judges a batch\'s average only once there are enough cups in it', () => {
    const snapshot = structuredClone(createSim(copyConfig()).snapshot());
    snapshot.yogurt.p8.fillHistogram = { fromG: 120, binG: 1, counts: [0, 0, 0, qa.fillsJudgedFrom - 1] };
    expect(reading('cup-weight', 'Average of the batch', snapshot)).toMatchObject({ value: '99 cups filled', verdict: 'wait' });
    snapshot.yogurt.p8.fillHistogram.counts[3] = qa.fillsJudgedFrom;
    expect(reading('cup-weight', 'Average of the batch', snapshot)).toMatchObject({ value: '123.5 g', limit: 'at least 125 g', verdict: 'bad' });
  });

  it('works out an average from a histogram\'s bins', () => {
    expect(meanFillG({ fromG: 120, binG: 1, counts: [0, 1, 3, 0] })).toEqual({ meanG: 122.25, cups: 4 });
    expect(meanFillG({ fromG: 120, binG: 1, counts: [0, 0] })).toBeNull();
    expect(meanFillG(undefined)).toBeNull();
  });

  it('lets set yogurt past the cooler, but not past its 45 minutes', () => {
    const snapshot = structuredClone(createSim(copyConfig()).snapshot());
    snapshot.yogurt.buffer.waitS = 2_000;
    snapshot.yogurt.buffer.coolerOutletC = null;
    expect(verdictOf(read('yogurt-cooler', snapshot))).toBe('ok');
    expect(reading('yogurt-cooler', 'Waiting to be filled', snapshot).limit).toBe('at most 45 min');
    snapshot.yogurt.buffer.waitS = 2_760;
    expect(verdictOf(read('yogurt-cooler', snapshot))).toBe('bad');
  });

  it('knows a pallet label\'s batch, and finds a date that should have left first', () => {
    const snapshot = structuredClone(createSim(copyConfig()).snapshot());
    snapshot.packs.packaging.lastPallet = { batchId: snapshot.packs.batches[0].id, palletNo: 7, atS: 0 };
    expect(verdictOf(read('pallet-label', snapshot))).toBe('ok');
    snapshot.packs.packaging.lastPallet = { batchId: 999, palletNo: 7, atS: 0 };
    expect(verdictOf(read('pallet-label', snapshot))).toBe('bad');
    expect(verdictOf(read('fefo', snapshot))).toBe('ok');
    snapshot.packs.warehouse.stock.reverse();
    expect(verdictOf(read('fefo', snapshot))).toBe('bad');
  });

  it('finds cans let go before their five days', () => {
    const snapshot = structuredClone(createSim(copyConfig()).snapshot());
    expect(verdictOf(read('can-hold', snapshot))).toBe('ok');
    const held = snapshot.scm.store.batches.find((batch) => batch.state === 'hold');
    if (!held) throw new Error('no batch on hold');
    held.state = 'released';
    expect(reading('can-hold', 'Let go too soon', snapshot)).toMatchObject({ value: held.code, verdict: 'bad' });
  });
});

describe('the lab\'s last word', () => {
  const lab = checkOf('lab');

  it('is on the batch whose incubation ends next', () => {
    const snapshot = start().snapshot();
    const batch = lab?.decides?.(snapshot);
    const onHold = snapshot.packs.batches.filter((one) => one.status === 'hold');
    expect(batch?.releaseAtS).toBe(Math.min(...onHold.map((one) => one.releaseAtS)));
    expect(verdictOf(read('lab', snapshot))).toBe('ok');
  });

  it('passes a batch: its packs are read, and there is nothing more to decide', () => {
    const sim = start();
    const batch = lab?.decides?.(sim.snapshot());
    if (!batch) throw new Error('no batch to decide on');
    sim.dispatch({ type: 'setQaResult', batchId: batch.id, result: 'pass' });
    sim.step(0.001);
    expect(reading('lab', 'Its packs', sim.snapshot())).toMatchObject({ value: 'Passed by you', verdict: 'ok' });
    expect(lab?.decides?.(sim.snapshot())).toBeNull();
  });

  it('fails a batch: it is blocked, and the check is out of its limits', () => {
    const sim = start();
    const batch = lab?.decides?.(sim.snapshot());
    if (!batch) throw new Error('no batch to decide on');
    sim.dispatch({ type: 'setQaResult', batchId: batch.id, result: 'fail' });
    sim.step(0.001);
    expect(verdictOf(read('lab', sim.snapshot()))).toBe('bad');
    expect(reading('lab', 'Blocked for a spoiled pack', sim.snapshot()).value).toBe(`Batch ${batch.id}`);
    // The next batch is up for a decision, not the one just failed.
    expect(lab?.decides?.(sim.snapshot())?.id).not.toBe(batch.id);
  });
});

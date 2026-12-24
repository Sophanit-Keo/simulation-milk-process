// The condensed milk line's process flow (src/ui/scmFlow.ts, phase 32): the steps of src/data/scmFlow.json, each with a
// reading, and the states they show on the line: at the opening, in a clean and a start, held back, with sandy crystals,
// and with the canning line cleaned, starved and stopped.
import { describe, expect, it } from 'vitest';
import { hToS, SCM_STAGE_IDS, type ScmSnapshot, type ScmStageId, type Snapshot } from '../../src/contracts';
import flowJson from '../../src/data/scmFlow.json';
import { dotPeriodS, processFlow, type FlowState } from '../../src/ui/processFlow';
import { parseScmFlow, SCM_FLOW, SCM_FLOW_READERS, scmProcessFlow } from '../../src/ui/scmFlow';
import { plantConfig } from '../helpers/plantConfig';
import { plantAt, startScm } from '../helpers/scmRun';

const C = plantConfig.scm;
const stepOf = (stage: ScmStageId, snap: Snapshot, id: string) => scmProcessFlow(stage, snap)?.steps.find((step) => step.id === id);
const textOf = (stage: ScmStageId, snap: Snapshot, id: string): string => stepOf(stage, snap, id)?.text ?? '';
const states = (stage: ScmStageId, snap: Snapshot): Record<string, FlowState> => Object.fromEntries((scmProcessFlow(stage, snap)?.steps ?? []).map((step) => [step.id, step.state]));

const opening = plantAt(startScm());
const openingWith = (change: (scm: ScmSnapshot) => void): Snapshot => {
  const scm = structuredClone(opening.scm);
  change(scm);
  return { ...opening, scm };
};

describe('src/data/scmFlow.json', () => {
  it('gives each condensed milk stage its steps, each with a name and what happens there, and the panel a reading for each', () => {
    expect([...SCM_FLOW.keys()]).toEqual([...SCM_STAGE_IDS]);
    for (const stage of SCM_STAGE_IDS) {
      expect(SCM_FLOW.get(stage)?.map((step) => step.id), `stage ${stage}`).toEqual(SCM_FLOW_READERS[stage]);
      for (const step of SCM_FLOW.get(stage) ?? []) expect(step.does, `${stage}.${step.id}`).toMatch(/^[A-Z0-9].{20,}[.]$/);
    }
  });

  it('names the filler and the seamer: an Elmar rotary piston filler, an Angelus seamer', () => {
    const names = Object.fromEntries((SCM_FLOW.get(21) ?? []).map((step) => [step.id, step.name]));
    expect(names).toMatchObject({ filler: 'Elmar rotary piston filler', seamer: 'Angelus seamer' });
  });

  it('says what plant.json holds: the syrup, the forewarming, the ratio, the tanks, the pistons and heads, the limits, the pallet, the hold', () => {
    const does = (stage: ScmStageId, id: string): string => SCM_FLOW.get(stage)?.find((step) => step.id === id)?.does ?? '';
    expect(does(17, 'silo')).toContain(`${C.silo.tempC} °C`);
    expect(does(17, 'separator')).toContain(`${plantConfig.standardization.creamFatPct}% fat`);
    expect(does(17, 'syrupTank')).toContain(`${C.recipe.syrupPct}% syrup at ${C.sugar.syrupC} °C`);
    expect(does(18, 'forewarmer')).toContain(`${C.forewarm.tempC} °C for ${C.forewarm.holdS} s`);
    expect(does(18, 'forewarmer')).toContain(`${C.evaporator.effectsC[0]} °C`);
    expect(does(18, 'effect1')).toContain(`${C.evaporator.effectsC[0]} °C`);
    expect(does(18, 'densityMeter')).toContain(`${C.recipe.sugarRatioMinPct}–${C.recipe.sugarRatioMaxPct}%`);
    expect(does(19, 'flashCooler')).toContain(`from ${C.evaporator.effectsC[2]} to ${C.cooling.seedC} °C`);
    expect(does(20, 'tank1')).toContain(`${C.tanks.capacityKg.toLocaleString('en-US')} kg`);
    expect(does(20, 'tank2')).toContain(`${C.cooling.seedC} to ${C.tanks.coldC} °C`);
    expect(does(20, 'tank3')).toContain(`${C.tanks.readyFrac * 100}%`);
    expect(does(21, 'filler')).toContain(`${C.filler.pistons} pistons`);
    expect(does(21, 'checkweigher')).toContain(`under ${C.filler.fill.underBelowG} g or over ${C.filler.fill.overAboveG} g`);
    expect(does(21, 'seamBench')).toContain(`every ${C.seamer.visualEveryS / 60} min`);
    expect(does(21, 'seamBench')).toContain(`every ${C.seamer.teardownEveryS / 3600} h`);
    expect(does(22, 'trayPacker')).toContain(`trays of ${C.store.cansPerTray}`);
    expect(does(22, 'palletizer')).toContain(`${C.store.traysPerPallet} trays, ${(C.store.traysPerPallet * C.store.cansPerTray).toLocaleString('en-US')} cans`);
    expect(does(22, 'rack')).toContain(`${C.store.tempC} °C`);
    expect(does(22, 'release')).toContain(`${C.store.holdDays} days`);
    expect(does(22, 'dock')).toContain(`${C.store.palletsPerTruck} pallets`);
  });

  it('refuses a file that misses a stage, repeats a step or leaves out what one does', () => {
    const copy = () => structuredClone(flowJson) as { stages: { stage: number; steps: Record<string, unknown>[] }[] };
    const missing = copy();
    missing.stages.pop();
    expect(() => parseScmFlow(missing)).toThrow(/scmFlow\.json.*has no stage 22/);
    const twice = copy();
    twice.stages[0]?.steps.push({ ...twice.stages[0]?.steps[0] });
    expect(() => parseScmFlow(twice)).toThrow(/appears twice/);
    const mute = copy();
    delete mute.stages[2]?.steps[1]?.does;
    expect(() => parseScmFlow(mute)).toThrow(/needs an id, a name and what it does/);
    const yogurt = copy();
    if (yogurt.stages[0]) yogurt.stages[0].stage = 15;
    expect(() => parseScmFlow(yogurt)).toThrow(/is not a condensed milk stage/);
  });
});

describe('the condensed milk flow on the line', () => {
  it('opens in production from the milk silo to the crystallizing tanks, the cans running (H139–H143)', () => {
    expect(Object.values(states(17, opening))).toEqual(['flow', 'flow', 'flow', 'flow', 'flow']);
    expect(textOf(17, opening, 'separator')).toBe('3.51 % fat · 189 L/h of cream');
    expect(textOf(17, opening, 'sugarSilo')).toBe('60 % full · 2,730 kg/h drawn');
    expect(Object.values(states(18, opening)).every((state) => state === 'flow')).toBe(true);
    expect(textOf(18, opening, 'effect2')).toBe('65 °C · leaves at 44.1 % solids · 4,200 kg/h of syrup in');
    expect(textOf(18, opening, 'densityMeter')).toBe('Forward: 63.6 % sugar in its water');
    expect(textOf(19, opening, 'seedDoser')).toBe('3.0 kg/h · gives crystals of 9.3 µm');
    expect(textOf(19, opening, 'toTank')).toBe('Tank 3 · 75 % full');
    expect(states(20, opening)).toEqual({ tank1: 'flow', tank2: 'hold', tank3: 'flow', tank4: 'idle', toFiller: 'flow' });
    expect(textOf(20, opening, 'toFiller')).toBe('Tank 1 at 18 °C');
    expect(textOf(21, opening, 'sterilizer')).toBe('210 cans a minute');
    expect(textOf(21, opening, 'filler')).toBe('15.0 rpm');
    expect(textOf(21, opening, 'seamer')).toBe('35.0 rpm · 6 heads');
    expect(states(22, opening)).toEqual({ trayPacker: 'flow', palletizer: 'flow', rack: 'hold', release: 'hold', dock: 'idle' });
    // One view for either line's stages: the yogurt's module draws both.
    expect(processFlow(21, opening)).toEqual(scmProcessFlow(21, opening));
  });

  it('runs the dots at the rate of what each stage moves, and stops them where nothing does', () => {
    for (const stage of SCM_STAGE_IDS) expect(scmProcessFlow(stage, opening)?.rateFrac, `stage ${stage}`).toBe(1);
    const slow = openingWith((scm) => {
      scm.canning.cansPerH = C.filler.rateCansPerH / 2;
      scm.milk.milkKgPerH = 0;
      scm.cooling.flowKgPerH = 0;
    });
    expect(SCM_STAGE_IDS.map((stage) => scmProcessFlow(stage, slow)?.rateFrac)).toEqual([0, 0, 0, 0.5, 0.5, 0.5]);
    expect(dotPeriodS(0)).toBe(0);
  });

  it('through a clean and the start after it: no milk drawn, nothing boils, then its milk goes round until it is thick enough', () => {
    const run = startScm();
    run.runTo(hToS(13), undefined, 10);
    const clean = plantAt(run);
    expect(clean.scm.evaporator.mode).toBe('cleaning');
    expect(states(17, clean)).toMatchObject({ silo: 'hold', separator: 'idle', milkTank: 'idle', sugarSilo: 'hold', syrupTank: 'hold' });
    expect(states(18, clean)).toEqual({ forewarmer: 'warn', effect1: 'warn', effect2: 'warn', effect3: 'warn', densityMeter: 'warn', steam: 'idle' });
    expect(textOf(18, clean, 'effect1')).toBe('Cleaning');
    expect(states(19, clean)).toEqual({ flashCooler: 'idle', seedDoser: 'idle', toTank: 'hold' });
    expect(textOf(19, clean, 'seedDoser')).toBe('Set to 0.05 %, none dosed');
    expect(states(21, clean).filler).toBe('flow');
    run.runTo(hToS(15.2), undefined, 10);
    const start = plantAt(run);
    expect(start.scm.evaporator.mode).toBe('starting');
    expect(states(18, start)).toMatchObject({ forewarmer: 'warn', effect3: 'warn', densityMeter: 'warn', steam: 'flow' });
    expect(textOf(18, start, 'densityMeter')).toMatch(/^Round again until 62\.5–64\.5 %: \d\d\.\d % sugar in its water$/);
  });

  it('holds the milk back at the density meter, red, once its solids leave the ratio\'s limits', () => {
    const run = startScm();
    run.setpoints.scmSolidsPct = 72;
    run.runTo(hToS(0.2));
    const held = plantAt(run);
    expect(held.scm.evaporator.mode).toBe('recirculating');
    expect(states(18, held)).toMatchObject({ effect3: 'bad', densityMeter: 'bad' });
    expect(textOf(18, held, 'densityMeter')).toMatch(/^Held back: 61\.\d % sugar in its water, outside 62\.5–64\.5 %$/);
    expect(textOf(18, held, 'effect3')).toMatch(/its milk goes round$/);
    expect(states(19, held).flashCooler).toBe('idle');
  });

  it('turns the seed doser and the tanks amber for crystals the tongue would feel', () => {
    const sandy = openingWith((scm) => {
      scm.cooling.crystalUm = 12.7;
      scm.tanks[0].crystalUm = 12.7;
    });
    expect(stepOf(19, sandy, 'seedDoser')).toMatchObject({ state: 'warn', text: '3.0 kg/h · gives crystals of 12.7 µm, over 10 µm' });
    expect(states(20, sandy).tank1).toBe('warn');
  });

  it('says why the cans stand: the daily clean, no tank ready, no lids, a failed teardown', () => {
    const cleaning = openingWith((scm) => Object.assign(scm.canning, { state: 'cleaning', cansPerH: 0 }));
    expect(stepOf(21, cleaning, 'filler')).toMatchObject({ state: 'warn', text: 'Daily clean' });
    expect(stepOf(22, cleaning, 'trayPacker')).toMatchObject({ state: 'warn', text: 'Daily clean' });
    const starved = openingWith((scm) => {
      Object.assign(scm.canning, { state: 'starved', cansPerH: 0 });
      scm.tanks[0].state = 'crystallizing';
    });
    expect(stepOf(21, starved, 'filler')).toMatchObject({ state: 'warn', text: 'Waiting for a ready tank' });
    expect(stepOf(20, starved, 'toFiller')).toMatchObject({ state: 'warn', text: 'No tank is ready: the filler waits' });
    const noLids = openingWith((scm) => Object.assign(scm.canning, { state: 'stopped', stopReason: 'lids', cansPerH: 0 }));
    expect(stepOf(21, noLids, 'seamer')).toMatchObject({ state: 'bad', text: 'Stopped: out of lids' });
    const seam = openingWith((scm) => {
      Object.assign(scm.canning, { state: 'stopped', stopReason: 'seam', cansPerH: 0 });
      scm.canning.seamer.ok = false;
      scm.canning.seamer.seams[2].overlapPct = 47;
    });
    expect(stepOf(21, seam, 'filler')).toMatchObject({ state: 'bad', text: 'Stopped: a seam failed its teardown' });
    expect(stepOf(21, seam, 'seamBench')).toMatchObject({ state: 'bad', text: 'Failed: lowest overlap 47 %' });
  });

  it('reads the palletizer\'s layer and trays, the pushed-off cans, the batch and the truck once the line has run', () => {
    const run = startScm();
    run.runTo(hToS(1));
    const snap = plantAt(run);
    const { openTrays, truck } = snap.scm.store;
    expect(textOf(22, snap, 'palletizer')).toBe(`layer ${Math.floor(openTrays / 8) + 1} of 12 · ${openTrays} of 96 trays`);
    expect(textOf(21, snap, 'checkweigher')).toMatch(/^passes 385–411 g · \d+ cans? pushed off$/);
    expect(textOf(21, snap, 'labeller')).toBe('batch SCM-008-1');
    expect(textOf(21, snap, 'filler')).toMatch(/^15\.0 rpm · last can \d{3}\.\d g$/);
    expect(textOf(21, snap, 'seamBench')).toMatch(/^Passed: lowest overlap \d\d % · next in 3 h 00 min$/);
    expect(states(22, snap).dock).toBe(truck === null ? 'idle' : truck.state === 'loading' ? 'flow' : 'hold');
  });
});

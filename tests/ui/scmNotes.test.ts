// The condensed milk line's machine notes (src/data/machineNotes.json, src/ui/scmNotes.ts, phase 32): which stage shows
// which, the numbers in their text held to plant.json and to the hand calculations' formulas, and their live readings:
// at the opening, in a clean, held back, with a failed teardown and with sandy crystals.
import { describe, expect, it } from 'vitest';
import { hToS, SCM_STAGE_IDS, type ScmSnapshot, type Snapshot } from '../../src/contracts';
import { seamOverlapPct } from '../../src/sim/scm/formulas';
import { MACHINE_NOTES, NOTE_FACTS, noteFacts, notesFor } from '../../src/ui/machineNotes';
import { SCM_NOTE_FACTS } from '../../src/ui/scmNotes';
import { plantConfig } from '../helpers/plantConfig';
import { plantAt, startScm } from '../helpers/scmRun';

const C = plantConfig.scm;
const { filler, seamer, evaporator, cooling, tanks, store, recipe } = C;
const thousands = (n: number): string => n.toLocaleString('en-US');
const note = (id: string) => MACHINE_NOTES.find((one) => one.id === id);
const textOf = (id: string): string => (note(id)?.sections ?? []).map((section) => section.text).join(' ');

const opening = plantAt(startScm());
const openingWith = (change: (scm: ScmSnapshot) => void): Snapshot => {
  const scm = structuredClone(opening.scm);
  change(scm);
  return { ...opening, scm };
};

describe('which note stands where', () => {
  it('explains the evaporator, the seed, the tanks, the filler and the seamer, the can line\'s checks and the store', () => {
    expect(Object.fromEntries(SCM_STAGE_IDS.map((stage) => [stage, notesFor(stage).map((one) => one.id)]))).toEqual({
      17: [],
      18: ['scmEvaporator'],
      19: ['scmSeeding'],
      20: ['scmCrystallizers'],
      21: ['elmarFiller', 'angelusSeamer', 'canSterilizer', 'canCheckweigher', 'seamBench'],
      22: ['canStore'],
    });
  });

  it('opens the filler\'s and the seamer\'s in stage 21, and leaves the smaller machines\' closed until asked for', () => {
    expect(notesFor(21).filter((one) => one.open).map((one) => one.id)).toEqual(['elmarFiller', 'angelusSeamer']);
    expect(note('elmarFiller')?.title).toBe('The Elmar piston filler');
    expect(note('angelusSeamer')?.title).toBe('The Angelus can seamer');
  });

  it('ends every note with what the 3D view shows, and gives each its live readings', () => {
    for (const id of Object.keys(SCM_NOTE_FACTS)) {
      expect(note(id)?.sections.at(-1)?.heading, id).toBe('In the 3D view');
      expect(Object.keys(noteFacts(id, opening) ?? {}), id).toEqual(Object.keys(NOTE_FACTS[id] ?? {}));
    }
  });
});

describe('the numbers the text gives', () => {
  it('the evaporator: the ratio\'s limits, the effects, the end point and its band, the steam, the clean (H139, H140)', () => {
    const text = textOf('scmEvaporator');
    expect(text).toContain(`at least ${recipe.sugarRatioMinPct}%`);
    expect(text).toContain(`Over ${recipe.sugarRatioMaxPct}%`);
    expect(text).toContain(`Outside ${recipe.sugarRatioMinPct}–${recipe.sugarRatioMaxPct}%`);
    expect(text).toContain(`about ${evaporator.solidsPct}% total solids`);
    expect(text).toContain(`${evaporator.effectsC[0]}, ${evaporator.effectsC[1]} and ${evaporator.effectsC[2]} °C`);
    expect(text).toContain(`about ${evaporator.steamPerWaterFrac} kg of steam`);
    // The solids at which the milk's water holds just the least and the most sugar: 1 − sugar ÷ (ratio's water), H140.
    const solids = evaporator.solidsPct;
    const at = (ratio: number): number => (100 * ratio * solids) / (ratio * solids + recipe.sugarPct * (100 - ratio));
    expect(text).toContain(`about ${at(recipe.sugarRatioMinPct).toFixed(1)} to ${at(recipe.sugarRatioMaxPct).toFixed(1)}% total solids`);
    expect(text).toContain(`After ${evaporator.runS / 3600} h of production the evaporator is cleaned for ${evaporator.cleanS / 3600} h`);
  });

  it('the seed: its dose and size, the cooling, and the crystals this dose and a smaller one give (H141)', () => {
    const text = textOf('scmSeeding');
    expect(text).toContain(`crystals of ${cooling.smoothMaxUm} µm or less`);
    expect(text).toContain(`from ${evaporator.effectsC[2]} to ${cooling.seedC} °C`);
    expect(text).toContain(`${cooling.seedPct}% of finely ground lactose, 3 kg in an hour's 6,000 kg`);
    expect(opening.scm.cooling.seedKgPerH).toBeCloseTo(3, 6);
    expect(opening.scm.evaporator.scmKgPerH).toBeCloseTo(6_000, 6);
    expect(text).toContain(`${cooling.seedUm} µm across`);
    expect(text).toContain(`a crystal of about ${opening.scm.cooling.crystalUm.toFixed(1)} µm`);
    const less = startScm();
    less.setpoints.scmSeedPct = 0.02;
    expect(text).toContain(`0.02% gives crystals of about ${less.scm().cooling.crystalUm.toFixed(1)} µm`);
  });

  it('the tanks: their size, the cooling, when they are ready and how long each step takes (H142, H143)', () => {
    const text = textOf('scmCrystallizers');
    expect(text).toContain(`${thousands(tanks.capacityKg)} kg`);
    expect(text).toContain(`from ${cooling.seedC} to ${tanks.coldC} °C`);
    expect(text).toContain(`once ${tanks.readyFrac * 100}%`);
    expect(tanks.count).toBe(4);
    expect(text).toContain(`fills in ${tanks.capacityKg / opening.scm.evaporator.scmKgPerH} h`);
    const drawKgPerH = (filler.rateCansPerH * filler.fill.targetG) / 1_000;
    expect(text).toContain(`feeds the filler for about ${Math.round(tanks.capacityKg / drawKgPerH)} h`);
    expect(text).toContain(`rinsed for ${tanks.rinseS / 60} min`);
  });

  it('the Elmar filler: its pistons, the declared and the target weight, a turn, the stroke, the machine, the daily clean (H143)', () => {
    const text = textOf('elmarFiller');
    expect(text).toContain(`declared ${filler.nominalG} g on average, so the filler aims at ${filler.fill.targetG} g`);
    expect(text).toContain(`A turn fills ${filler.pistons} cans, so ${thousands(filler.rateCansPerH)} cans an hour take ${opening.scm.canning.filler.rpm} turns a minute`);
    const { strokeMm, densityKgPerL } = opening.scm.canning.filler;
    expect(text).toContain(`At ${densityKgPerL.toFixed(2)} kg/L, ${filler.fill.targetG} g of condensed milk are ${Math.round(filler.fill.targetG / densityKgPerL)} mL: a stroke of ${strokeMm.toFixed(1)} mm in a bore of ${filler.boreMm} mm`);
    // 2¾ by 6 inches, in millimetres.
    expect(text).toContain('2¾ by 6 inches');
    expect(filler.boreMm).toBeCloseTo(2.75 * 25.4, 6);
    expect(filler.maxStrokeMm).toBeCloseTo(6 * 25.4, 6);
    expect(text).toContain(`This line runs it at ${filler.rateCansPerH / 60}`);
    expect(text).toContain(`at 0${C.canningClean.atS / 3600}:00 it is taken apart, washed and sterilized, which takes ${C.canningClean.durationS / 3600} h`);
  });

  it('the Angelus seamer: its heads, a turn, the seam it makes and the one that fails (H143, H144)', () => {
    const text = textOf('angelusSeamer');
    const { seam } = seamer;
    expect(seamer.heads).toBe(6);
    expect(text).toContain(`A turn seams ${seamer.heads} cans, so ${thousands(filler.rateCansPerH)} cans an hour take ${opening.scm.canning.seamer.rpm} turns a minute`);
    expect(text).toContain(`overlap by at least ${seam.minOverlapPct}%`);
    expect(text).toContain(`at least ${seam.minTightnessPct}% free of wrinkles`);
    // The set seam's overlap, and that of one whose cover hook comes out 0.25 mm short.
    const overlap = (coverHookMm: number): number => seamOverlapPct(seam, seam.heightMm, seam.bodyHookMm, coverHookMm);
    expect(text).toContain(`overlaps by about ${Math.round(overlap(seam.coverHookMm))}%`);
    expect(text).toContain('0.25 mm less is enough to fail');
    expect(overlap(seam.coverHookMm - 0.25)).toBeLessThan(seam.minOverlapPct);
    expect(text).toContain(`This line runs it at ${filler.rateCansPerH / 60}`);
  });

  it('the checks: the weigher\'s limits and spread, the seam bench\'s times and limits', () => {
    const weigher = textOf('canCheckweigher');
    expect(weigher).toContain(`a can under ${filler.fill.underBelowG} g`);
    expect(weigher).toContain(`one over ${filler.fill.overAboveG} g`);
    expect(Math.round(filler.nominalG * 0.97)).toBe(filler.fill.underBelowG);
    expect(weigher).toContain(`about ${filler.fill.sigmaG} g round the target of ${filler.fill.targetG} g`);
    expect(weigher).toContain(`about ${filler.lightCanFrac * 10_000} cans in 10,000`);
    const bench = textOf('seamBench');
    expect(bench).toContain(`Every ${seamer.visualEveryS / 60} min of running`);
    expect(bench).toContain(`every ${seamer.teardownEveryS / 3600} h one from each`);
    expect(bench).toContain(`under ${seamer.seam.minOverlapPct}% or a tightness under ${seamer.seam.minTightnessPct}% fails`);
    expect(bench).toContain(`stops for ${seamer.repairS / 60} min`);
  });

  it('the store: the hold, its places, a day\'s pallets and the truck (H145)', () => {
    const text = textOf('canStore');
    expect(note('canStore')?.summary).toContain(`${store.holdDays} days`);
    expect(text).toContain(`stand ${store.holdDays} days at 25 °C`);
    expect(text).toContain(`${store.positions} pallets at ${store.tempC} °C`);
    expect(text).toContain(`Once ${store.palletsPerTruck} pallets are released`);
    // A day of 23 h of canning, less the cans the bench and the weigher take: 127 whole pallets (H145).
    const dayCans = filler.rateCansPerH * 23;
    expect(text).toContain(`about ${Math.round((dayCans * (1 - filler.lightCanFrac)) / (store.cansPerTray * store.traysPerPallet) + 0.8)}`);
  });
});

describe('the live readings', () => {
  it('as the line opens: forward at 74.0% and 63.6%, the seed, the tanks, the filler and the seamer running', () => {
    expect(noteFacts('scmEvaporator', opening)).toEqual({
      Now: { text: 'Sending condensed milk forward', state: 'ok' },
      'Total solids': { text: '74.0 %, set to 74.0 %', state: 'ok' },
      'Sugar in its water': { text: '63.6 %, goes forward at 62.5–64.5 %', state: 'ok' },
      'Water boiled off': { text: '12,200 kg/h', state: 'ok' },
      'Steam, with the forewarming': { text: '1,710 kg/h', state: 'ok' },
    });
    expect(noteFacts('scmSeeding', opening)).toEqual({
      'Out of the cooler': { text: '30 °C, from 60 °C', state: 'ok' },
      'Lactose dosed': { text: '3.0 kg/h, 0.05 % of the flow', state: 'ok' },
      'In 100 g of its water': { text: '40.2 g of lactose; 10 g stay dissolved', state: 'ok' },
      'Crystals this seed gives': { text: '9.3 µm · smooth, under 10 µm', state: 'ok' },
    });
    expect(noteFacts('scmCrystallizers', opening)).toEqual({
      'Filling up': { text: 'Tank 3, 75 % full', state: 'ok' },
      Crystallizing: { text: 'Tank 2, 90 % done', state: 'ok' },
      Ready: { text: 'None', state: 'idle' },
      'Feeding the filler': { text: 'Tank 1, 60 % left', state: 'ok' },
      'Crystals in the cans': { text: '9.3 µm · smooth, under 10 µm', state: 'ok' },
    });
    expect(noteFacts('elmarFiller', opening)).toMatchObject({
      Now: { text: 'Running · 210 cans a minute', state: 'ok' },
      Speed: { text: '15.0 rpm · 12,600 cans/h', state: 'ok' },
      'Piston stroke': { text: '79.9 mm, at most 152.4 mm', state: 'ok' },
      'Milk in the bowl': { text: '1.300 kg/L', state: 'ok' },
      'Last can': { text: '—', state: 'idle' },
    });
    expect(noteFacts('angelusSeamer', opening)).toMatchObject({
      Speed: { text: '35.0 rpm · 6 heads', state: 'ok' },
      'Last teardown': { text: 'Passed day 8 · 06:00', state: 'ok' },
      Lids: { text: '100 % of the supply', state: 'ok' },
    });
    expect(noteFacts('angelusSeamer', opening)?.['Lowest overlap']?.text).toMatch(/^\d\d %, must be 55 % or more$/);
  });

  it('after an hour: the last can and the batch\'s mean, the light cans, the bench\'s next look, the store', () => {
    const run = startScm();
    run.runTo(hToS(1.1));
    const snap = plantAt(run);
    const elmar = noteFacts('elmarFiller', snap);
    expect(elmar?.['Last can']?.text).toMatch(/^\d{3}\.\d g, the target 398 g$/);
    expect(elmar?.['Mean of the batch']).toEqual({ text: '398.0 g, declared 397 g', state: 'ok' });
    expect(noteFacts('canSterilizer', snap)?.Now).toEqual({ text: 'Steam on · 210 cans a minute', state: 'ok' });
    expect(noteFacts('canCheckweigher', snap)?.['Too light']?.text).toMatch(/^\d+ cans?$/);
    expect(noteFacts('seamBench', snap)).toMatchObject({ 'Next look': { text: 'in 24 min' }, 'Next teardown': { text: 'in 2 h 54 min' }, 'Cans held back': { text: '0 cans', state: 'ok' } });
    expect(noteFacts('canStore', snap)).toMatchObject({ 'On hold': { text: '641 pallets', state: 'ok' }, 'Next release': { text: 'SCM-003-1 in 6 h 54 min · 15 batches on hold' } });
  });

  it('in the evaporator\'s clean: nothing boils, nothing is dosed, the filler goes on', () => {
    const run = startScm();
    run.runTo(hToS(13), undefined, 10);
    const clean = plantAt(run);
    expect(noteFacts('scmEvaporator', clean)).toEqual({
      Now: { text: 'Cleaning · 2 h 00 min left', state: 'warn' },
      'Total solids': { text: '—', state: 'idle' },
      'Sugar in its water': { text: '—', state: 'idle' },
      'Water boiled off': { text: 'None goes forward', state: 'idle' },
      'Steam, with the forewarming': { text: 'Shut', state: 'idle' },
    });
    expect(noteFacts('scmSeeding', clean)).toMatchObject({ 'Out of the cooler': { text: 'Nothing comes forward', state: 'idle' }, 'Lactose dosed': { text: 'None now, set to 0.05 %', state: 'idle' } });
    expect(noteFacts('elmarFiller', clean)?.Speed?.state).toBe('ok');
  });

  it('red for a ratio that holds the milk back, amber for sandy crystals', () => {
    const run = startScm();
    run.setpoints.scmSolidsPct = 72;
    run.setpoints.scmSeedPct = 0.02;
    run.runTo(hToS(0.2));
    const held = plantAt(run);
    const facts = noteFacts('scmEvaporator', held);
    expect(facts?.Now?.state).toBe('bad');
    expect(facts?.['Total solids']?.text).toMatch(/^7[23]\.\d %, set to 72\.0 %$/);
    expect(facts?.['Sugar in its water']).toMatchObject({ state: 'bad' });
    expect(noteFacts('scmSeeding', held)?.['Crystals this seed gives']).toMatchObject({ state: 'warn' });
  });

  it('red for a teardown that failed: the seamer\'s lowest overlap, the cans held back, the filler standing', () => {
    const failed = openingWith((scm) => {
      Object.assign(scm.canning, { state: 'stopped', stopReason: 'seam', cansPerH: 0, remainingS: 1_500 });
      scm.canning.rejects.seamHold = 50_368;
      Object.assign(scm.canning.seamer, { ok: false, rpm: 0, nextVisualS: null, nextTeardownS: null, teardowns: { passed: 0, failed: 1 } });
      scm.canning.seamer.seams[2].overlapPct = 47;
      scm.canning.seamer.seams[2].tightnessPct = 65;
    });
    expect(noteFacts('angelusSeamer', failed)).toMatchObject({
      Now: { text: 'Stopped: a seam failed its teardown · 25 min left', state: 'bad' },
      Speed: { text: 'Standing', state: 'idle' },
      'Last teardown': { state: 'bad' },
      'Lowest overlap': { text: '47 %, must be 55 % or more', state: 'bad' },
      'Lowest tightness': { text: '65 %, must be 70 % or more', state: 'bad' },
    });
    expect(noteFacts('seamBench', failed)).toMatchObject({
      'Next look': { text: 'Only while it runs', state: 'idle' },
      'Teardowns so far': { text: '0 passed · 1 failed', state: 'bad' },
      'Cans held back': { text: '50,368 cans', state: 'warn' },
    });
    expect(noteFacts('elmarFiller', failed)?.Now?.state).toBe('bad');
  });

  it('warns while the lids or the empty cans are down to their refill call, and turns red once they are out', () => {
    const low = openingWith((scm) => {
      scm.canning.supply = { cansPct: 20, lidsPct: 25 };
    });
    expect(noteFacts('angelusSeamer', low)?.Lids).toEqual({ text: '25 % of the supply', state: 'warn' });
    expect(noteFacts('canSterilizer', low)?.['Empty cans']).toEqual({ text: '20 % of the supply', state: 'warn' });
    const out = openingWith((scm) => {
      Object.assign(scm.canning, { state: 'stopped', stopReason: 'lids', cansPerH: 0 });
      scm.canning.supply.lidsPct = 0;
    });
    expect(noteFacts('angelusSeamer', out)?.Lids).toEqual({ text: '0 % of the supply', state: 'bad' });
  });

  it('gives none for a snapshot without the line', () => {
    const { scm: _scm, ...before } = opening;
    expect(noteFacts('elmarFiller', before as unknown as Snapshot)).toBeNull();
    expect(noteFacts('nothing', opening)).toBeNull();
  });
});

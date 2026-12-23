// The condensed milk line live (phase 32, D35–D38) against the hand calculations: H139–H146 in the running line, and
// its first day, H147 (plan/hand-calculations.md, "Phase 32: the condensed milk line"). Each expected value is worked by
// hand there; only `process` changes one, with a source.
import { beforeAll, describe, expect, it } from 'vitest';
import { hToS, sToH, type ScmTankState } from '../../../src/contracts';
import { expectWithin } from '../../helpers/expectWithin';
import { copyConfig, plantConfig } from '../../helpers/plantConfig';
import { startScm } from '../../helpers/scmRun';

const { scm: plant } = plantConfig;
const RATE = plant.filler.rateCansPerH;

describe('how the night left it (D38)', () => {
  const { tanks, evaporator, store, canning } = startScm().scm();

  it('one tank feeds the filler, one is crystallizing, one filling and one empty', () => {
    expect(tanks.map((tank) => tank.state)).toEqual(['emptying', 'crystallizing', 'filling', 'empty']);
    expect(tanks.map((tank) => tank.levelKg)).toEqual([18_000, 30_000, 22_500, 0]);
    // H147: full 12 h ago, full 4.75 h ago, and three quarters full.
    [99.11, 90.01, 42.92].forEach((pct, i) => expectWithin(tanks[i].crystallizedPct, pct, 5e-3));
    [18.001, 18.146, 22.406].forEach((tempC, i) => expectWithin(tanks[i].tempC, tempC, 1e-3));
    expectWithin(sToH((tanks[1].readyAtS ?? 0) - plantConfig.clock.startTimeS), 2.0767, 1e-4);
    expectWithin(sToH(plantConfig.clock.startTimeS - (tanks[0].readyAtS ?? 0)), 5.173, 1e-3);
  });

  it('the evaporator is 8 h into its run, making 6,000 kg/h at 74% total solids and a sugar ratio of 63.636%', () => {
    expect(evaporator).toMatchObject({ mode: 'production', runSinceCleanS: 28_800, inLimits: true });
    expectWithin(evaporator.scmKgPerH, 6_000, 1e-6);
    expectWithin(evaporator.sugarRatioPct, 63.636, 1e-3);
  });

  it('the store holds the last five days\' batches, 635 pallets, and one more just released (H145)', () => {
    expect(store.batches).toHaveLength(16);
    expect(store.batches.map((batch) => batch.pallets)).toEqual([39, ...Array.from({ length: 5 }, () => [44, 44, 39]).flat()]);
    expect([store.palletsReleased, store.palletsHeld]).toEqual([39, 635]);
    expect(store.batches.at(0)).toMatchObject({ code: 'SCM-002-3', state: 'released' });
    expect(store.batches.at(-1)).toMatchObject({ code: 'SCM-007-3', state: 'hold' });
    // What the plant made before it opened is not counted as made.
    expect([store.traysMade, store.palletsMade, canning.cansMade]).toEqual([0, 0, 0]);
  });
});

describe('the first day (H147)', () => {
  const run = startScm();
  /** When each tank came into each state, from the opening. */
  const changes: { tank: number; state: ScmTankState; atS: number }[] = [];
  let firstTankerS: number | null = null;
  let firstSugarS: number | null = null;
  beforeAll(() => {
    let was = run.scm().tanks.map((tank) => tank.state);
    let siloL = Number.POSITIVE_INFINITY;
    let sugarKg = Number.POSITIVE_INFINITY;
    run.runTo(hToS(24), (atS) => {
      const { tanks, milk, sugar } = run.scm();
      tanks.forEach((tank, i) => {
        if (tank.state !== was[i]) changes.push({ tank: i + 1, state: tank.state, atS });
      });
      was = tanks.map((tank) => tank.state);
      if (firstTankerS === null && milk.silo.levelL > siloL) firstTankerS = atS;
      if (firstSugarS === null && sugar.silo.levelKg > sugarKg) firstSugarS = atS;
      siloL = milk.silo.levelL;
      sugarKg = sugar.silo.levelKg;
    });
  });
  const change = (tank: number, state: ScmTankState): number => {
    const found = changes.find((one) => one.tank === tank && one.state === state);
    if (!found) throw new Error(`tank ${tank} was never ${state}`);
    return sToH(found.atS);
  };

  it('fills tank 3 by 1.25 h and has it ready at 8.077 h; tank 2 is ready at 2.077 h and feeds the filler from 3.590 h', () => {
    expectWithin(change(3, 'crystallizing'), 1.25, 1e-3);
    expectWithin(change(3, 'ready'), 8.0767, 1e-3);
    expectWithin(change(2, 'ready'), 2.0767, 1e-3);
    expectWithin(change(2, 'emptying'), 3.5896, 2e-3);
    expectWithin(change(1, 'cleaning'), 3.5896, 2e-3);
    // Rinsed for half an hour, it fills again once tank 4 is full.
    expectWithin(change(1, 'empty'), 4.0896, 2e-3);
    expectWithin(change(4, 'filling'), 1.25, 1e-3);
    expectWithin(change(1, 'filling'), 6.25, 1e-3);
  });

  it('cleans the evaporator at 12 h, after 20 h of production, and sends milk forward again at 15.330 h', () => {
    expectWithin(sToH(run.when(/^Evaporator cleaning after 20 h/)), 12, 1e-3);
    // 3 h of cleaning and 1,186.7 s for the solids to climb from 24.396% to 73.05%.
    expectWithin(sToH(run.when(/^Evaporator sends condensed milk forward again/)), 15.3296, 1e-3);
    expectWithin(run.line.process.totals().startingS, 1_186.7, 2);
  });

  it('makes 124,029 kg of condensed milk from 289,385 kg of milk and 56,430 kg of sugar, with 35.8 t of steam', () => {
    const totals = run.line.process.totals();
    expectWithin(totals.scmKg, 124_029, 5);
    expectWithin(totals.milkKg, 289_385, 10);
    expectWithin(totals.sugarKg, 56_430, 3);
    expectWithin(totals.rawDrawnL, 293_289, 10);
    expectWithin(totals.creamL, 3_904, 1);
    expectWithin(totals.waterKg, 252_172, 10);
    expectWithin(totals.steamKg, 35_841, 5);
  });

  it('takes its first tanker at 0.423 h and its first sugar at 4.396 h', () => {
    expectWithin(sToH(firstTankerS ?? 0), 0.4229, 1e-3);
    expectWithin(sToH(firstSugarS ?? 0), 4.396, 1e-3);
  });

  it('fills 289,800 cans in 20,700 turns, cutting open 30 on the seam bench and looking at seams 41 times', () => {
    const totals = run.line.canning.totals();
    expect(totals).toMatchObject({ turns: 20_700, cansFilled: 289_800, cansTaken: 30, visualChecks: 41, teardowns: { passed: 5, failed: 0 } });
    expect(totals.starvedS).toBe(0);
    expect(totals.cleaningS).toBe(3_600);
    expect(totals.refills).toEqual({ cans: 36, lids: 54 });
  });

  it('throws out about 145 light cans, a twentieth of a percent, and none for their weight otherwise', () => {
    const { rejects, cansFilled, cansMade } = run.line.canning.totals();
    // Binomial, n = 289,800 and p = 0.0005: 144.9 ± 3 × 12.0.
    expectWithin(rejects.underFill, 144.9, 37);
    expect(rejects.overFill).toBe(0);
    expect(cansFilled).toBe(cansMade + rejects.underFill + 30);
  });

  it('draws 397.975 g a can on average', () => {
    const { drawnKg, cansFilled } = run.line.canning.totals();
    expectWithin((1_000 * drawnKg) / cansFilled, 397.975, 0.02);
  });

  it('closes three batches of 44, 44 and 39 pallets and ships five trucks', () => {
    const { batches, trucksShipped } = run.scm().store;
    const today = batches.filter((batch) => batch.code.startsWith('SCM-008-'));
    expect(today.map((batch) => batch.pallets)).toEqual([44, 44, 38]);
    expect(today.map((batch) => batch.state)).toEqual(['hold', 'hold', 'open']);
    today.forEach((batch, i) => expectWithin(batch.cans, [100_738, 100_738, 88_144][i], 30));
    expect(trucksShipped).toBe(5);
  });
});

describe('ten days', () => {
  const DAYS = 10;
  const run = startScm();
  let maxOnTanksKg = 0;
  let readyWaitS = Number.POSITIVE_INFINITY;
  let mostPallets = 0;
  beforeAll(() => {
    let was = run.scm().tanks;
    run.runTo(hToS(24 * DAYS), (atS) => {
      if (atS % 60 !== 0) return;
      const { tanks, store } = run.scm();
      maxOnTanksKg = Math.max(maxOnTanksKg, tanks.reduce((sum, tank) => sum + tank.levelKg, 0));
      mostPallets = Math.max(mostPallets, store.palletsHeld + store.palletsReleased);
      tanks.forEach((tank, i) => {
        if (tank.state === 'emptying' && was[i].state === 'ready') readyWaitS = Math.min(readyWaitS, plantConfig.clock.startTimeS + atS - (tank.readyAtS ?? 0));
      });
      was = tanks;
    });
  }, 60_000);

  it('never leaves the filler waiting: a ready tank stands at least an hour before it is needed', () => {
    const totals = run.line.canning.totals();
    expect(totals.starvedS).toBe(0);
    expect(totals.cansFilled).toBe(DAYS * 289_800);
    expect(sToH(readyWaitS)).toBeGreaterThan(1);
    expect(maxOnTanksKg).toBeLessThanOrEqual(4 * 30_000);
  });

  it('the evaporator stands by 1 to 2 h a day for a tank, and cleans once in 20 h of production', () => {
    const totals = run.line.process.totals();
    expect(sToH(totals.standbyS) / DAYS).toBeGreaterThan(1);
    expect(sToH(totals.standbyS) / DAYS).toBeLessThan(2);
    // 10 cleans of 3 h in 193.45 h of production.
    expect(totals.cleans).toBe(10);
    expect(totals.recirculatingS).toBe(0);
  });

  it('conserves the milk, the sugar and the condensed milk', () => {
    const totals = run.line.process.totals();
    const held = run.line.process.inventory();
    expectWithin(36_000 + totals.tankerInL - totals.rawDrawnL, held.siloL, 1e-3);
    expectWithin(totals.rawDrawnL - totals.creamL, totals.milkKg, 1e-3);
    expectWithin(36_000 + totals.sugarInKg - totals.sugarKg, held.sugarKg, 1e-3);
    expectWithin(totals.milkKg + totals.syrupKg, totals.waterKg + totals.scmKg, 1e-3);
    expectWithin(70_500 + totals.scmKg - totals.toFillerKg, held.tanksKg, 1e-3);
    expectWithin(totals.toFillerKg, run.line.canning.totals().drawnKg, 1e-6);
  });

  it('accounts for every can: made, thrown out or cut open; packed, in the store or shipped', () => {
    const cans = run.line.canning.totals();
    expect(cans.cansMade + cans.rejects.underFill + cans.rejects.overFill + cans.rejects.seamHold + cans.cansTaken).toBe(cans.cansFilled);
    expect(run.line.store.totals().cansPacked).toBe(cans.cansMade);
    const { store } = run.scm();
    // 674 pallets were there as it opened.
    expect(674 + store.palletsMade).toBe(store.palletsHeld + store.palletsReleased + store.palletsShipped);
  });

  it('ships 5.77 trucks a day of 22 pallets, holding some 635 pallets in 800 places', () => {
    const { store } = run.scm();
    expect(store.palletsShipped).toBe(22 * store.trucksShipped);
    // 127 pallets a day, 39 of them released as the plant opened; a truck's load may still be waiting.
    expectWithin(store.trucksShipped, (DAYS * 127 + 39) / 22, 2.5);
    expectWithin(store.palletsHeld, 635, 44);
    expect(mostPallets).toBeLessThan(plant.store.positions);
  });

  it('writes about 16 entries a day', () => {
    expect(run.log.length / DAYS).toBeLessThan(18);
    expect(run.log.some((entry) => entry.kind === 'bad' || entry.kind === 'warn')).toBe(false);
  });
});

describe('the end point\'s check (H140)', () => {
  it('holds its milk back at a set point under the sugar limit, and sends it forward again once back', () => {
    const run = startScm();
    run.runTo(600);
    run.setpoints.scmSolidsPct = 72;
    run.runTo(hToS(1));
    const held = run.view();
    // The solids fall from 74 toward 72% with a time constant of 300 s: under 73.0503% after 300 × ln(2 ÷ 1.0503) = 193.2 s.
    expectWithin(run.when(/holds its milk back: 72\.0% total solids leaves 61\.3% sugar in the water, under 62\.5%/) - 600, 193.2, 1);
    expect(held.scm.evaporator).toMatchObject({ mode: 'recirculating', inLimits: false, scmKgPerH: 0, milkKgPerH: 0 });
    expect(held.statuses[18]).toBe('bad');
    expect(held.statuses[19]).toBe('idle');
    expect(held.scm.energy.steamKgPerH).toBeGreaterThan(1_600);
    const { scmKg } = run.line.process.totals();
    run.runTo(hToS(2));
    expect(run.line.process.totals().scmKg).toBe(scmKg);
    run.setpoints.scmSolidsPct = 74;
    run.runTo(hToS(2.5));
    expect(run.scm().evaporator.mode).toBe('production');
    expect(run.log.at(-1)).toMatchObject({ kind: 'ok', message: expect.stringContaining('forward again') });
  });

  it('holds it back over the limit too, where the sugar would crystallize', () => {
    const run = startScm();
    run.setpoints.scmSolidsPct = 75.5;
    run.runTo(hToS(1));
    expect(run.scm().evaporator.mode).toBe('recirculating');
    expect(run.log.some((entry) => entry.kind === 'bad' && /over 64\.5%, where the sugar would crystallize/.test(entry.message))).toBe(true);
  });

  it('at a set point outside the limits, never starts again after a clean', () => {
    const run = startScm();
    run.runTo(hToS(12.5));
    run.setpoints.scmSolidsPct = 72;
    run.runTo(hToS(17));
    expect(run.scm().evaporator.mode).toBe('recirculating');
    expect(run.scm().evaporator.runSinceCleanS).toBe(0);
  });

  it('a set point within the limits changes the density, and so the filler\'s stroke', () => {
    const run = startScm();
    run.setpoints.scmSolidsPct = 74.7;
    run.runTo(hToS(24));
    const { filler } = run.scm().canning;
    // 398 g ÷ 1.3037 kg/L ÷ 38.3198 cm².
    expectWithin(filler.densityKgPerL, 1.3037, 1e-4);
    expectWithin(filler.strokeMm, 79.67, 0.01);
  });
});

describe('the lactose seed (H141)', () => {
  it('a fifth of the dose grows crystals of 15.7 µm by the time the tank is ready, and the log and the lamps say so', () => {
    const run = startScm();
    run.setpoints.scmSeedPct = 0.01;
    run.runTo(hToS(14));
    const { statuses, scm } = run.view();
    expectWithin(scm.cooling.crystalUm, 15.962, 1e-3);
    expect(run.log.some((entry) => entry.kind === 'warn' && /^Crystallizing tank 4: lactose crystals of 16\.0 µm, over the 10 µm/.test(entry.message))).toBe(true);
    expect([statuses[19], statuses[20]]).toEqual(['idle', 'warn']); // the evaporator cleans, so nothing flows
    expectWithin(Math.max(...scm.tanks.map((tank) => tank.crystalUm)), 15.7, 0.3);
  });
});

describe('the canning line\'s interlocks (D36)', () => {
  it('waits for a tank at 18,000 cans/h, once logged a wait, and keeps no backlog of turns', () => {
    const run = startScm();
    run.setpoints.scmRateCansPerH = 18_000;
    let mostTurns = 0;
    let turns = 0;
    let waited = false;
    run.runTo(hToS(24), () => {
      const now = run.line.canning.totals().turns;
      mostTurns = Math.max(mostTurns, now - turns);
      turns = now;
      if (run.atS % 60 === 0 && run.scm().canning.state === 'starved') {
        waited = true;
        expect(run.view().statuses[21]).toBe('warn');
      }
    });
    expect(waited).toBe(true);
    // A turn every 2.8 s: never more than one a second.
    expect(mostTurns).toBe(1);
    const totals = run.line.canning.totals();
    expect(sToH(totals.starvedS)).toBeGreaterThan(3);
    expect(run.log.filter((entry) => /^Canning line waiting: no crystallizing tank is ready/.test(entry.message)).length).toBeLessThan(8);
  });

  it('stops when the lids run out before their refill, and runs again once it comes', () => {
    const config = copyConfig();
    config.scm.supply.refillS = 1_800;
    const run = startScm({}, config);
    run.runTo(hToS(1));
    // At 3.5 cans a second, 6,000 lids last 1,714 s; the refill comes 1,800 s after the 1,286 s it takes to reach a quarter.
    expectWithin(run.when(/^Canning line stopped: out of lids/), 1_714, 8);
    expectWithin(run.when(/^Canning line runs again: the lids are refilled/), 3_086, 8);
    const totals = run.line.canning.totals();
    expectWithin(totals.stoppedS.lids, 1_372, 12);
  });

  it('cleans every day from 05:00 to 06:00, then cuts open its first cans', () => {
    const run = startScm();
    run.runTo(hToS(23.5));
    expect(run.scm().canning).toMatchObject({ state: 'cleaning', remainingS: 1_800, cansPerH: 0 });
    const { teardowns } = run.line.canning.totals();
    run.runTo(hToS(24) + 10);
    expect(run.scm().canning.state).toBe('running');
    expect(run.line.canning.totals().teardowns.passed).toBe(teardowns.passed + 1);
    expect(run.scm().canning.seamer.lastTeardownS).toBeGreaterThan(plantConfig.clock.startTimeS + hToS(24));
  });

  it('repeats exactly from its seed, and a different seed draws differently', () => {
    const cans = (seed: number): unknown => {
      const config = copyConfig();
      config.seed = seed;
      const run = startScm({}, config);
      run.runTo(hToS(6));
      return run.scm().canning;
    };
    expect(cans(plantConfig.seed)).toEqual(cans(plantConfig.seed));
    expect(cans(plantConfig.seed)).not.toEqual(cans(plantConfig.seed + 1));
  });
});

describe('a seam that fails its teardown (H144)', () => {
  /** Seaming head 3 set 0.5 mm short in the cover hook from 3 h to 4.2 h. */
  const run = startScm({
    conditions: {
      seam: (timeS, head) => {
        const atH = sToH(timeS - plantConfig.clock.startTimeS);
        return head === 3 && atH > 3 && atH < 4.2 ? { ...plant.seamer.seam, coverHookMm: 1.6 } : plant.seamer.seam;
      },
    },
  });
  let before: { cansMade: number; packed: number };
  beforeAll(() => {
    run.runTo(hToS(4) - 5);
    before = { cansMade: run.scm().canning.cansMade, packed: run.scm().store.batches.at(-1)?.cans ?? 0 };
    run.runTo(hToS(4.25));
  });

  it('stops the line at the 4 h teardown and names the head and its overlap', () => {
    expectWithin(sToH(run.when(/^Angelus seamer stopped: teardown failed \(head 3 overlap 4\d%\)/)), 4, 1e-3);
    const { scm, statuses } = run.view();
    expect(scm.canning).toMatchObject({ state: 'stopped', stopReason: 'seam', cansPerH: 0, seamer: { ok: false } });
    expect(statuses[21]).toBe('bad');
    expectWithin(scm.canning.remainingS, 900, 3);
    expect(scm.canning.seamer.seams.filter((seam) => seam.overlapPct < plant.seamer.seam.minOverlapPct).map((seam) => seam.head)).toEqual([3]);
  });

  it('holds every can made since the last teardown that passed, and pulls them out of the store', () => {
    const { canning, store } = run.scm();
    expect(before.cansMade).toBeGreaterThan(50_000);
    expect(canning.cansMade).toBe(0);
    expectWithin(canning.rejects.seamHold, before.cansMade, 30);
    expect(before.packed).toBe(before.cansMade);
    expect(store.batches.at(-1)).toMatchObject({ code: 'SCM-008-1', state: 'open', cans: 0, pallets: 0 });
    const totals = run.line.canning.totals();
    expect(totals.cansMade + totals.rejects.underFill + totals.rejects.seamHold + totals.cansTaken).toBe(totals.cansFilled);
    expect(run.line.store.totals().cansPulled).toBe(totals.rejects.seamHold);
  });

  it('runs again after 30 min with the rolls set, its first cans on the seam bench', () => {
    run.runTo(hToS(4.6));
    expectWithin(sToH(run.when(/^Angelus seamer runs again: the seaming rolls are set/)), 4.5, 2e-3);
    const { canning } = run.scm();
    expect(canning).toMatchObject({ state: 'running', stopReason: null, seamer: { ok: true, teardowns: { passed: 1, failed: 1 } } });
    expect(canning.cansMade).toBeGreaterThan(0);
    // 0.1 h of cans at the plant's rate.
    expectWithin(canning.cansMade, 0.1 * RATE, 30);
  });
});

describe('the can store (H145)', () => {
  it('releases a batch five days after its shift ends, then ships it a truck at a time, oldest first', () => {
    const run = startScm();
    run.runTo(hToS(8) + 60);
    // Day 3's first shift ended on day 3 at 14:00; five days later it is day 8, 14:00.
    expectWithin(sToH(run.when(/^Can store: batch SCM-003-1 released/)), 8, 1e-3);
    const { store } = run.scm();
    expect(store.batches[1]).toMatchObject({ code: 'SCM-003-1', state: 'released', pallets: 44 });
    // The opening's 39 pallets gave one truck of 22; the 17 left and the 44 just released call the next.
    expect(store.trucksShipped).toBe(1);
    expect(store.truck).toMatchObject({ id: 2, state: 'arriving', pallets: 0, load: 22 });
    // It backs up in 30 min and loads 22 pallets in 20.
    run.runTo(hToS(8.5) + 600);
    expect(run.scm().store.truck).toMatchObject({ id: 2, state: 'loading', pallets: 11 });
    expect(run.scm().store.batches[0]).toMatchObject({ code: 'SCM-002-3', pallets: 6 });
    run.runTo(hToS(8.5) + 1_260);
    expect(run.scm().store.trucksShipped).toBe(2);
    // 17 pallets of the older batch and 5 of the next.
    expect(run.scm().store.batches[0]).toMatchObject({ code: 'SCM-003-1', pallets: 39 });
  });

  it('counts trays and pallets from the cans, closing a batch\'s last ones part-full', () => {
    const run = startScm({ storeHistory: false });
    run.runTo(hToS(1));
    const { store, canning } = run.scm();
    const trays = Math.floor(canning.cansMade / 24);
    expect(store.batches).toHaveLength(1);
    expect(store.traysMade).toBe(trays);
    expect(store.palletsMade).toBe(Math.floor(trays / 96));
    expect(store.openTrays).toBe(trays % 96);
  });
});

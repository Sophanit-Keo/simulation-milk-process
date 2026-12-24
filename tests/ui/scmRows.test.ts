// The condensed milk line in words (src/ui/scmRows.ts), phase 32: the panels of stages 17–22 on the live line as it
// opens (H139–H146), through a clean and a start, and on hand-made snapshots for each fault it can show.
import { describe, expect, it } from 'vitest';
import { hToS, SCM_STAGE_IDS, type ScmCanningSnapshot, type ScmSnapshot, type ScmStageId, type ScmTank, type Snapshot } from '../../src/contracts';
import { createSim } from '../../src/sim';
import { PANEL_STATE_ROWS } from '../../src/ui/panelRows';
import {
  nextScmRelease,
  scmBatchText,
  scmCanningText,
  scmEvaporatorText,
  scmFillText,
  scmNextCleanText,
  scmPlacesText,
  scmRatioText,
  scmRejectsText,
  scmReleaseText,
  scmSeamChecksText,
  scmSmoothText,
  scmSupplyText,
  scmTankText,
  scmTeardownText,
  scmTruckText,
} from '../../src/ui/scmRows';
import { plantConfig } from '../helpers/plantConfig';
import { startScm } from '../helpers/scmRun';

const OPEN_S = plantConfig.clock.startTimeS;
const opening = startScm().scm();
const scmWith = (change: (scm: ScmSnapshot) => void): ScmSnapshot => {
  const scm = structuredClone(opening);
  change(scm);
  return scm;
};
const canningWith = (change: (canning: ScmCanningSnapshot) => void): ScmCanningSnapshot => scmWith((scm) => change(scm.canning)).canning;
const rowsOf = (stage: ScmStageId, snapshot: Snapshot) => Object.fromEntries((PANEL_STATE_ROWS[stage] ?? []).map((row) => [row.key, row.read(snapshot)]));

describe('the rows of stages 17–22', () => {
  const snap = createSim(plantConfig).snapshot();

  it('name one part of the line each, in the way the milk goes', () => {
    const keys = Object.fromEntries(SCM_STAGE_IDS.map((stage) => [stage, PANEL_STATE_ROWS[stage]?.map((row) => row.key)]));
    expect(keys).toEqual({
      17: ['scmRawMilk', 'scmSyrup', 'scmMilkSilo', 'scmSugarSilo'],
      18: ['scmEvaporator', 'scmRatio', 'scmEffects', 'scmNextClean', 'scmSteam'],
      19: ['scmFlash', 'scmLactose', 'scmSmooth'],
      20: ['scmTank1', 'scmTank2', 'scmTank3', 'scmTank4'],
      21: ['scmCanning', 'scmBatch', 'scmFiller', 'scmFill', 'scmRejects', 'scmSeamer', 'scmTeardown', 'scmSeamChecks', 'scmSupply'],
      22: ['scmTrays', 'scmPlaces', 'scmRelease', 'scmTruck'],
    });
  });

  it('read the hand calculations’ figures as the line opens', () => {
    expect(rowsOf(17, snap)).toEqual({
      scmRawMilk: { text: '14,189 L/h · 189 L/h of it leaves as cream', status: 'ok' },
      scmSyrup: { text: '4,200 kg/h at 85 °C, into effect 2', status: 'ok' },
      scmMilkSilo: { text: '36,000 of 60,000 L · next tanker under 50 %', status: 'ok' },
      scmSugarSilo: { text: '36,000 of 60,000 kg · next delivery under 40 %', status: 'ok' },
    });
    expect(rowsOf(18, snap)).toEqual({
      scmEvaporator: { text: 'Sending condensed milk forward', status: 'ok' },
      scmRatio: { text: '63.6 % · goes forward at 62.5–64.5 %', status: 'ok' },
      scmEffects: { text: '17.2 → 44.1 → 74.0 %', status: 'ok' },
      scmNextClean: { text: 'After 12 h 00 min more of production', status: 'idle' },
      scmSteam: { text: '1,710 kg/h · gas 1,325 kW', status: 'ok' },
    });
    expect(rowsOf(19, snap)).toEqual({
      scmFlash: { text: '6,000 kg/h, from 60 to 30 °C at once', status: 'ok' },
      scmLactose: { text: '30.2 g of the 40.2 g in 100 g of water', status: 'ok' },
      scmSmooth: { text: '9.3 µm · smooth, under 10 µm', status: 'ok' },
    });
    expect(rowsOf(20, snap)).toEqual({
      scmTank1: { text: 'Feeding the filler · 60 % left', status: 'ok' },
      scmTank2: { text: 'Crystallizing · 90 % done at 18.1 °C · ready in 2 h 04 min', status: 'ok' },
      scmTank3: { text: 'Filling · 75 % · 22.4 °C, 43 % crystallized', status: 'ok' },
      scmTank4: { text: 'Empty · rinsed, waiting to fill', status: 'idle' },
    });
    const canning = rowsOf(21, snap);
    expect(canning.scmCanning).toEqual({ text: 'Running · 210 cans a minute', status: 'ok' });
    expect(canning.scmFiller).toEqual({ text: '15.0 rpm · 14 pistons, stroke 79.9 mm', status: 'ok' });
    expect(canning.scmSeamer).toEqual({ text: '35.0 rpm · 6 heads, a can each a turn', status: 'ok' });
    expect(canning.scmTeardown.text).toMatch(/^Passed day 8 · 06:00 · overlap 6\d % or more, tightness [78]\d %$/);
    expect(canning.scmSupply).toEqual({ text: 'Cans 100 % · lids 100 %', status: 'ok' });
    expect(rowsOf(22, snap)).toEqual({
      scmTrays: { text: '0 trays packed · the open pallet at 0 of 96', status: 'ok' },
      scmPlaces: { text: '674 of 800 pallet places · 20 °C', status: 'ok' },
      scmRelease: { text: 'SCM-003-1 in 8 h 00 min · 15 batches on hold', status: 'ok' },
      scmTruck: { text: 'None at the dock · called at 22 released pallets · 0 shipped', status: 'idle' },
    });
  });

  it('show a dash for a snapshot from before the line', () => {
    const { scm: _scm, ...older } = snap;
    for (const stage of SCM_STAGE_IDS) for (const row of PANEL_STATE_ROWS[stage] ?? []) expect(row.read(older as Snapshot), row.key).toEqual({ text: '—', status: 'idle' });
  });
});

describe('the evaporator in words', () => {
  it('follows a clean and the start after it (H147)', () => {
    const run = startScm();
    run.runTo(hToS(13), undefined, 5);
    expect(scmEvaporatorText(run.scm())).toEqual({ text: 'Cleaning · 2 h 00 min left', status: 'warn' });
    expect(scmRatioText(run.scm())).toEqual({ text: '— · goes forward at 62.5–64.5 %', status: 'idle' });
    expect(scmNextCleanText(run.scm())).toEqual({ text: 'Under way', status: 'warn' });
    run.runTo(hToS(15.2), undefined, 5);
    expect(scmEvaporatorText(run.scm())).toEqual({ text: 'Starting: its milk goes round until it is thick enough', status: 'warn' });
    expect(scmRatioText(run.scm())).toEqual({ text: expect.stringMatching(/^5\d\.\d % · goes forward/), status: 'warn' });
    expect(scmNextCleanText(run.scm()).text).toBe('After 20 h 00 min more of production');
  });

  it('turns red while it holds its milk back, and names the crystals too large', () => {
    const run = startScm();
    run.setpoints.scmSolidsPct = 72;
    run.setpoints.scmSeedPct = 0.02;
    run.runTo(hToS(1), undefined, 1);
    expect(scmEvaporatorText(run.scm())).toEqual({ text: 'Held back: the sugar ratio is out of its limits', status: 'bad' });
    expect(scmRatioText(run.scm())).toEqual({ text: '61.3 % · goes forward at 62.5–64.5 %', status: 'bad' });
    expect(scmSmoothText(run.scm())).toEqual({ text: expect.stringMatching(/^1[23]\.\d µm · sandy, over 10 µm$/), status: 'warn' });
  });

  it('stands by without a tank to fill', () => {
    expect(scmEvaporatorText(scmWith((scm) => (scm.evaporator.mode = 'standby')))).toEqual({ text: 'Standing by: every crystallizing tank is in use', status: 'idle' });
  });
});

describe('a crystallizing tank in words', () => {
  const tank = (change: Partial<ScmTank>): ScmTank => ({ ...opening.tanks[0], ...change });
  it('says ready and rinsing, and turns amber on crystals the tongue would feel', () => {
    expect(scmTankText(tank({ state: 'ready', crystalUm: 9.2 }), OPEN_S)).toEqual({ text: 'Ready · crystals of 9.2 µm', status: 'ok' });
    expect(scmTankText(tank({ state: 'ready', crystalUm: 12.5 }), OPEN_S)).toEqual({ text: 'Ready · crystals of 12.5 µm', status: 'warn' });
    expect(scmTankText(tank({ state: 'cleaning', levelKg: 0 }), OPEN_S)).toEqual({ text: 'Rinsing', status: 'warn' });
    expect(scmTankText(undefined, OPEN_S)).toEqual({ text: '—', status: 'idle' });
  });
});

describe('the canning line in words', () => {
  it('says why it stands, and for how long', () => {
    const say = (change: Partial<ScmCanningSnapshot>) => scmCanningText(canningWith((canning) => Object.assign(canning, change)));
    expect(say({ state: 'starved' })).toEqual({ text: 'Waiting for milk · no crystallizing tank is ready', status: 'warn' });
    expect(say({ state: 'stopped', stopReason: 'cans', remainingS: 200 })).toEqual({ text: 'Stopped: out of empty cans · 3 min 20 s left', status: 'bad' });
    expect(say({ state: 'stopped', stopReason: 'lids', remainingS: 60 }).text).toBe('Stopped: out of lids · 1 min 00 s left');
    expect(say({ state: 'stopped', stopReason: 'seam', remainingS: 1_500 })).toEqual({ text: 'Stopped: a seam failed its teardown · 25 min left', status: 'bad' });
    expect(say({ state: 'cleaning', remainingS: 3_000 })).toEqual({ text: 'Daily clean · 50 min left', status: 'warn' });
  });

  it('gives the batch its count and best before day, and each fill its verdict', () => {
    expect(scmBatchText(opening.canning)).toEqual({ text: 'None yet', status: 'idle' });
    const madeS = hToS(24 * 7 + 6);
    const batch = { code: 'SCM-008-1', madeS, expiresS: madeS + hToS(24 * 365), cans: 1 };
    expect(scmBatchText(canningWith((canning) => (canning.currentBatch = batch)))).toEqual({ text: 'SCM-008-1 · 1 can · best before day 373', status: 'ok' });
    const fill = (lastFillG: number | null) => scmFillText(canningWith((canning) => (canning.filler.lastFillG = lastFillG)));
    expect(fill(null)).toEqual({ text: 'No can yet', status: 'idle' });
    expect(fill(385)).toEqual({ text: '385.0 g · passes 385–411 g', status: 'ok' });
    expect(fill(362.4)).toEqual({ text: '362.4 g · rejected, outside 385–411 g', status: 'warn' });
  });

  it('names the head a teardown failed on, and the cans held for it', () => {
    const failed = canningWith((canning) => {
      canning.seamer.ok = false;
      canning.seamer.lastTeardownS = OPEN_S + hToS(4);
      canning.seamer.teardowns = { passed: 1, failed: 1 };
      canning.seamer.seams = canning.seamer.seams.map((seam) => ({ ...seam, overlapPct: seam.head === 3 ? 47.2 : 64, tightnessPct: 88 }));
      canning.rejects = { underFill: 12, overFill: 1, seamHold: 50_368 };
    });
    expect(scmTeardownText(failed)).toEqual({ text: 'Failed day 8 · 10:00 · head 3 overlap 47 %, tightness 88 %', status: 'bad' });
    expect(scmRejectsText(failed)).toEqual({ text: 'Light 12 · heavy 1 · held for their seams 50,368', status: 'warn' });
    expect(scmSeamChecksText(failed, OPEN_S + hToS(4)).status).toBe('warn');
  });

  it('counts down to the next checks, while the line runs', () => {
    const checks = (change: Partial<ScmCanningSnapshot['seamer']>, timeS: number) => scmSeamChecksText(canningWith((canning) => Object.assign(canning.seamer, change)), timeS);
    expect(checks({ nextVisualS: OPEN_S + 720, nextTeardownS: OPEN_S + hToS(3.2), teardowns: { passed: 1, failed: 0 } }, OPEN_S)).toEqual({ text: 'Look in 12 min · teardown in 3 h 12 min · 1 passed, 0 failed', status: 'ok' });
    expect(checks({ nextVisualS: null, nextTeardownS: null, teardowns: { passed: 5, failed: 0 } }, OPEN_S)).toEqual({ text: 'When the line runs · 5 passed, 0 failed', status: 'idle' });
  });

  it('turns the supplies amber at their refill call and red once one has run out', () => {
    const supply = (cansPct: number, lidsPct: number, change: Partial<ScmCanningSnapshot> = {}) => scmSupplyText(canningWith((canning) => Object.assign(canning, { supply: { cansPct, lidsPct } }, change)));
    expect(supply(84, 62)).toEqual({ text: 'Cans 84 % · lids 62 %', status: 'ok' });
    expect(supply(84, 24).status).toBe('warn');
    expect(supply(84, 0, { state: 'stopped', stopReason: 'lids' })).toEqual({ text: 'Cans 84 % · lids 0 %', status: 'bad' });
  });
});

describe('the can store in words', () => {
  it('names the batch read next, and none when none is on hold', () => {
    expect(nextScmRelease(opening)?.code).toBe('SCM-003-1');
    expect(scmReleaseText(opening, OPEN_S)).toEqual({ text: 'SCM-003-1 in 8 h 00 min · 15 batches on hold', status: 'ok' });
    expect(scmReleaseText(scmWith((scm) => (scm.store.batches = [])), OPEN_S)).toEqual({ text: 'None on hold', status: 'idle' });
  });

  it('turns amber once it holds more pallets than it has places for', () => {
    expect(scmPlacesText(scmWith((scm) => (scm.store.palletsHeld = 801)))).toMatchObject({ status: 'warn' });
  });

  it('follows a truck from the call to the road', () => {
    const say = (change: Partial<ScmSnapshot['store']>) => scmTruckText(scmWith((scm) => Object.assign(scm.store, change)), OPEN_S);
    expect(say({ truck: null, trucksShipped: 2 })).toEqual({ text: 'None at the dock · called at 22 released pallets · 2 shipped', status: 'idle' });
    expect(say({ truck: { id: 3, state: 'arriving', pallets: 0, load: 22, untilS: OPEN_S + 720 }, trucksShipped: 2 })).toEqual({ text: 'Truck 3 at the dock in 12 min · 2 shipped', status: 'ok' });
    expect(say({ truck: { id: 3, state: 'loading', pallets: 13, load: 22, untilS: OPEN_S + 500 }, trucksShipped: 2 })).toEqual({ text: 'Truck 3 loading, 13 of 22 pallets · 2 shipped', status: 'ok' });
  });
});

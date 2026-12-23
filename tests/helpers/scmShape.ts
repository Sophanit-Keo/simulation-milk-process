// Every shape rule of contracts v13's Snapshot.scm (src/contracts/scm.ts) that a consumer may rely on, and the agreement
// between it, the stage 17–22 values and the condensed milk line's points (src/sim/scm/view.ts).
import { expect } from 'vitest';
import {
  SCM_BATCH_STATES,
  SCM_CANNING_STATES,
  SCM_EVAPORATOR_MODES,
  SCM_LINE_POINT_IDS,
  SCM_STAGE_IDS,
  SCM_STOP_REASONS,
  SCM_TANK_STATES,
  type MassLevel,
  type PlantConfig,
  type ScmStageId,
  type Snapshot,
} from '../../src/contracts';

const finiteAtLeast0 = (value: unknown): boolean => typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isCount = (value: unknown): boolean => Number.isInteger(value) && (value as number) >= 0;
const BATCH_CODE = /^SCM-\d{3}-[1-3]$/;

/** Fails unless every named number is finite and at least 0. */
function expectNumbers(values: object, keys: readonly string[], where: string): void {
  for (const key of keys) {
    const value = (values as Record<string, unknown>)[key];
    if (!finiteAtLeast0(value)) expect.fail(`${where}.${key} is ${String(value)}`);
  }
}

function expectMass({ levelKg, capacityKg }: MassLevel, where: string): void {
  if (!(capacityKg > 0 && levelKg >= 0 && levelKg <= capacityKg + 1e-6)) expect.fail(`${where} holds ${levelKg} of ${capacityKg} kg`);
}

export function expectWellFormedScm(snap: Snapshot, config: PlantConfig, where: string): void {
  const { scm, timeS } = snap;
  const plant = config.scm;
  expect(scm, `${where}: scm`).toBeDefined();
  const { milk, sugar, evaporator, cooling, tanks, canning, store, kpis, energy } = scm;

  expectNumbers(milk, ['rawLph', 'milkKgPerH', 'fatPct', 'snfPct'], `${where}: milk`);
  if (!(milk.silo.levelL >= 0 && milk.silo.levelL <= milk.silo.capacityL)) expect.fail(`${where}: the milk silo holds ${milk.silo.levelL} L`);
  expectNumbers(sugar, ['sugarKgPerH', 'syrupKgPerH', 'syrupPct', 'syrupC'], `${where}: sugar`);
  expectMass(sugar.silo, `${where}: the sugar silo`);

  // The evaporator: nothing goes forward unless it produces, and then its sugar ratio is within the limits.
  expect(SCM_EVAPORATOR_MODES, `${where}: evaporator.mode`).toContain(evaporator.mode);
  expectNumbers(evaporator, ['modeRemainingS', 'milkKgPerH', 'syrupKgPerH', 'waterKgPerH', 'scmKgPerH', 'solidsPct', 'sugarRatioPct', 'runSinceCleanS'], `${where}: evaporator`);
  expect(evaporator.mode === 'cleaning' ? evaporator.modeRemainingS > 0 : evaporator.modeRemainingS === 0, `${where}: evaporator.modeRemainingS`).toBe(true);
  if (evaporator.mode === 'production') expect(evaporator.inLimits, `${where}: milk goes forward only within the sugar ratio's limits`).toBe(true);
  else expect(evaporator.scmKgPerH, `${where}: no milk goes forward while ${evaporator.mode}`).toBe(0);
  if (evaporator.mode === 'recirculating' || evaporator.mode === 'starting') expect(evaporator.inLimits, `${where}: held back or starting outside the limits`).toBe(false);
  expect(evaporator.runSinceCleanS, `${where}: evaporator.runSinceCleanS`).toBeLessThanOrEqual(evaporator.runLimitS + config.clock.fastStepS);
  expect(evaporator.effects, `${where}: one entry an effect`).toHaveLength(plant.evaporator.effectsC.length);
  // What goes in comes out: milk and syrup, as condensed milk and vapour.
  const outKgPerH = evaporator.scmKgPerH + evaporator.waterKgPerH;
  if (Math.abs(evaporator.milkKgPerH + evaporator.syrupKgPerH - outKgPerH) > 1e-6) expect.fail(`${where}: ${evaporator.milkKgPerH} + ${evaporator.syrupKgPerH} kg/h in, ${outKgPerH} out`);

  expectNumbers(cooling, ['flowKgPerH', 'inletC', 'outletC', 'lactoseGPer100G', 'finalLactoseGPer100G', 'seedPct', 'seedKgPerH', 'crystalUm', 'smoothMaxUm'], `${where}: cooling`);
  expect(cooling.flowKgPerH, `${where}: the flash cooler takes what the evaporator sends`).toBe(evaporator.scmKgPerH);

  expect(tanks, `${where}: one entry per crystallizing tank`).toHaveLength(plant.tanks.count);
  expect(tanks.filter((tank) => tank.state === 'filling').length, `${where}: one tank fills at a time`).toBeLessThanOrEqual(1);
  expect(tanks.filter((tank) => tank.state === 'emptying').length, `${where}: one tank feeds the filler`).toBeLessThanOrEqual(1);
  tanks.forEach((tank, i) => {
    const at = `${where}: tank ${i + 1}`;
    expect(SCM_TANK_STATES, `${at} state`).toContain(tank.state);
    expectMass(tank, at);
    expectNumbers(tank, ['tempC', 'solidsPct', 'crystallizedPct', 'crystalUm'], at);
    expect(tank.crystallizedPct, `${at} crystallized`).toBeLessThanOrEqual(100);
    const holds = tank.state !== 'empty' && tank.state !== 'cleaning';
    expect(holds, `${at}: ${tank.state} with ${tank.levelKg} kg`).toBe(tank.levelKg > 0);
    if (holds) {
      expect(tank.tempC >= plant.tanks.coldC - 1e-9 && tank.tempC <= plant.cooling.seedC + 1e-9, `${at} at ${tank.tempC} °C`).toBe(true);
      expect(tank.crystalUm >= plant.cooling.seedUm - 1e-9, `${at}: crystals of ${tank.crystalUm} µm, no smaller than the seed`).toBe(true);
    }
    if (tank.state === 'ready' || tank.state === 'emptying') {
      expect(tank.crystallizedPct, `${at} feeds the filler only once ready`).toBeGreaterThanOrEqual(100 * plant.tanks.readyFrac - 1e-6);
      expect(tank.readyAtS !== null && tank.readyAtS <= timeS, `${at} ready at ${String(tank.readyAtS)}`).toBe(true);
    } else if (tank.state === 'crystallizing') {
      expect(tank.readyAtS !== null && tank.readyAtS >= timeS - 1e-6, `${at} ready at ${String(tank.readyAtS)}`).toBe(true);
    } else {
      expect(tank.readyAtS, `${at} while ${tank.state}`).toBeNull();
    }
  });

  expectWellFormedCanning(snap, config, where);

  // The store: its pallets add up, its batches stand oldest first, and none is released early.
  expect(store.batches.reduce((sum, batch) => sum + batch.pallets, 0), `${where}: the store's pallets`).toBe(store.palletsHeld + store.palletsReleased);
  expect([store.palletsHeld, store.palletsReleased, store.openTrays, store.traysMade, store.palletsMade, store.trucksShipped, store.palletsShipped].every(isCount), `${where}: whole store counts`).toBe(true);
  expect(store.openTrays, `${where}: the open pallet`).toBeLessThan(plant.store.traysPerPallet);
  expect(store.batches.filter((batch) => batch.state === 'open').length, `${where}: one open batch at most`).toBeLessThanOrEqual(1);
  store.batches.forEach((batch, i) => {
    const at = `${where}: batch ${batch.code}`;
    expect(batch.code, at).toMatch(BATCH_CODE);
    expect(SCM_BATCH_STATES, at).toContain(batch.state);
    expect(isCount(batch.cans) && isCount(batch.pallets), `${at}: ${batch.cans} cans, ${batch.pallets} pallets`).toBe(true);
    expect(batch.state === 'open', `${at}: a release time once closed`).toBe(batch.releaseS === null);
    if (batch.releaseS !== null) expect(batch.state === 'released', `${at}: ${batch.state} until ${batch.releaseS}, now ${timeS}`).toBe(batch.releaseS <= timeS + 1e-6);
    if (i > 0) expect(store.batches[i - 1].code < batch.code, `${at} after ${store.batches[i - 1].code}`).toBe(true);
  });
  if (store.truck) {
    expect(['arriving', 'loading'], `${where}: truck state`).toContain(store.truck.state);
    expect(store.truck.pallets >= 0 && store.truck.pallets <= store.truck.load && store.truck.load === plant.store.palletsPerTruck, `${where}: truck load`).toBe(true);
    expect(store.truck.state === 'arriving' ? store.truck.pallets === 0 : true, `${where}: nothing on a truck still arriving`).toBe(true);
    expect(store.truck.untilS, `${where}: truck until`).toBeGreaterThanOrEqual(timeS - 1e-6);
  }

  // KPIs, stage values and points read the same numbers.
  expectNumbers(kpis, ['scmKgPerH', 'sugarRatioPct', 'crystalUm', 'cansPerH', 'cansMade', 'palletsHeld', 'trucksShipped'], `${where}: scm KPI`);
  expect(kpis).toMatchObject({ scmKgPerH: evaporator.scmKgPerH, sugarRatioPct: evaporator.sugarRatioPct, cansPerH: canning.cansPerH, cansMade: canning.cansMade, palletsHeld: store.palletsHeld, trucksShipped: store.trucksShipped });
  expectNumbers(energy, ['steamKgPerH', 'gasKw', 'steamKg', 'gasKwh'], `${where}: scm energy`);
  for (const id of SCM_STAGE_IDS) expect(snap.stages[id]?.id, `${where}: stage ${id}`).toBe(id);
  const values = (id: ScmStageId) => snap.stages[id].values;
  expect(values(17).milkKgPerH, where).toBe(milk.milkKgPerH);
  expect(values(18).solidsPct, where).toBe(evaporator.solidsPct);
  expect(values(19).crystalUm, where).toBe(cooling.crystalUm);
  expect(values(20).readyCount, where).toBe(tanks.filter((tank) => tank.state === 'ready').length);
  expect(values(21).cansMade, where).toBe(canning.cansMade);
  expect(values(22).palletsHeld, where).toBe(store.palletsHeld);
  for (const id of SCM_LINE_POINT_IDS) {
    const point = snap.line[id];
    if (!(point && Number.isFinite(point.tempC) && finiteAtLeast0(point.flowLph))) expect.fail(`${where}: line.${id} is ${JSON.stringify(point)}`);
  }
}

function expectWellFormedCanning(snap: Snapshot, config: PlantConfig, where: string): void {
  const { canning } = snap.scm;
  const plant = config.scm;
  expect(SCM_CANNING_STATES, `${where}: canning.state`).toContain(canning.state);
  expect(canning.stopReason === null || SCM_STOP_REASONS.includes(canning.stopReason), `${where}: canning.stopReason`).toBe(true);
  expect(canning.stopReason !== null, `${where}: a stop reason only while stopped`).toBe(canning.state === 'stopped');
  const running = canning.state === 'running';
  if (!running) expect([canning.cansPerH, canning.filler.rpm, canning.seamer.rpm], `${where}: nothing turns while ${canning.state}`).toEqual([0, 0, 0]);
  expect(canning.remainingS > 0 ? canning.state === 'cleaning' || canning.stopReason === 'seam' : true, `${where}: time left only in a clean or a repair`).toBe(true);
  const { underFill, overFill, seamHold } = canning.rejects;
  expect([canning.cansMade, canning.cansTaken, underFill, overFill, seamHold].every(isCount), `${where}: whole can counts`).toBe(true);
  expect(canning.filler.pistons, where).toBe(plant.filler.pistons);
  expect(canning.filler.strokeMm > 0 && canning.filler.strokeMm <= plant.filler.maxStrokeMm, `${where}: a stroke of ${canning.filler.strokeMm} mm`).toBe(true);
  const { counts, binG } = canning.fillHistogram;
  expect(binG > 0 && counts.length > 0 && counts.every(isCount), `${where}: canning.fillHistogram`).toBe(true);
  expect(canning.seamer.seams, `${where}: a seam from each head`).toHaveLength(plant.seamer.heads);
  canning.seamer.seams.forEach((seam, i) => {
    expect(seam.head, `${where}: seam ${i + 1}`).toBe(i + 1);
    expectNumbers(seam, ['thicknessMm', 'heightMm', 'bodyHookMm', 'coverHookMm', 'overlapPct', 'tightnessPct'], `${where}: seam ${i + 1}`);
  });
  const passes = canning.seamer.seams.every((seam) => seam.overlapPct >= plant.seamer.seam.minOverlapPct && seam.tightnessPct >= plant.seamer.seam.minTightnessPct);
  expect(canning.seamer.ok, `${where}: the teardown's verdict`).toBe(passes);
  expect(running ? canning.seamer.nextTeardownS !== null : canning.seamer.nextTeardownS === null, `${where}: the next teardown while running`).toBe(true);
  for (const pct of [canning.supply.cansPct, canning.supply.lidsPct]) expect(pct >= 0 && pct <= 100, `${where}: a supply at ${pct}%`).toBe(true);
  if (canning.currentBatch) {
    const batch = canning.currentBatch;
    expect(batch.code, `${where}: batch code`).toMatch(BATCH_CODE);
    expect(batch.expiresS > batch.madeS && isCount(batch.cans), `${where}: batch dates and cans`).toBe(true);
    expect(counts.reduce((sum, count) => sum + count, 0), `${where}: the histogram weighs every can of the batch at least`).toBeGreaterThanOrEqual(batch.cans);
  }
}

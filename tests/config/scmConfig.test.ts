// plant.json schema 15 (phase 32, D34–D38): the condensed milk line's block, key by key. checkPlantConfig refuses a
// missing or out-of-range key, and the other lines' keys keep their values (D34).
import { describe, expect, it } from 'vitest';
import { checkPlantConfig, SCM_NUMBER_KEYS, SETPOINT_RANGES, type PlantConfig } from '../../src/contracts';
import { solidsWindowPct } from '../../src/sim/scm/formulas';
import { copyConfig, plantConfig } from '../helpers/plantConfig';

/** Deletes or sets one dotted key under scm in a fresh copy of the shipped config. */
function withScm(path: string, value: unknown): PlantConfig {
  const config = copyConfig();
  const keys = path.split('.');
  const last = keys.pop() as string;
  const parent = keys.reduce<Record<string, unknown>>((node, key) => node[key] as Record<string, unknown>, config.scm as unknown as Record<string, unknown>);
  if (value === undefined) delete parent[last];
  else parent[last] = value;
  return config;
}

const problemsWith = (path: string, value: unknown): string[] => checkPlantConfig(withScm(path, value));

describe('plant.json schema 15', () => {
  it('is at schema 15 or later (phase 32 added the condensed milk line\'s block, phase 33\'s schema 16 the QA walk\'s limits) and passes checkPlantConfig', () => {
    expect(plantConfig.schemaVersion).toBe(16);
    expect(checkPlantConfig(plantConfig)).toEqual([]);
  });

  it('holds D35\'s defaults: the recipe, the forewarming, the evaporator, the seed and the tanks', () => {
    const { recipe, forewarm, evaporator, cooling, tanks } = plantConfig.scm;
    expect(recipe).toMatchObject({ fatPct: 8.2, snfPct: 20.3, sugarPct: 45.5, syrupPct: 65, sugarRatioMinPct: 62.5, sugarRatioMaxPct: 64.5 });
    expect(forewarm).toMatchObject({ tempC: 115, holdS: 90, toEvaporatorC: 70 });
    expect(evaporator).toMatchObject({ milkKgPerH: 14_000, solidsPct: 74, effectsC: [70, 65, 60], syrupEffect: 2, runS: 72_000, cleanS: 10_800 });
    expect(cooling).toMatchObject({ seedC: 30, seedPct: 0.05, smoothMaxUm: 10, finalLactoseGPer100G: 10 });
    expect(tanks).toMatchObject({ count: 4, capacityKg: 30_000, coldC: 18, crystalTauS: 10_800, readyFrac: 0.95 });
  });

  it('meets the Codex standard for sweetened condensed milk: at least 8% fat and 28% milk solids', () => {
    const { fatPct, snfPct } = plantConfig.scm.recipe;
    expect(fatPct).toBeGreaterThanOrEqual(8);
    expect(fatPct + snfPct).toBeGreaterThanOrEqual(28);
  });

  it('holds D36\'s and D37\'s defaults: the Elmar filler, the Angelus seamer and the store', () => {
    const { filler, seamer, store } = plantConfig.scm;
    // 14 pistons of 2¾ × 6 inches; six seaming heads.
    expect(filler).toMatchObject({ pistons: 14, boreMm: 69.85, maxStrokeMm: 152.4, rateCansPerH: 12_600, nominalG: 397 });
    expect(seamer).toMatchObject({ heads: 6, visualEveryS: 1_800, teardownEveryS: 14_400 });
    expect(seamer.seam).toMatchObject({ minOverlapPct: 55, minTightnessPct: 70 });
    expect(store).toMatchObject({ cansPerTray: 24, traysPerPallet: 96, holdDays: 5, palletsPerTruck: 22 });
  });

  it('puts every set point inside the range its slider and the sim accept, and lets the solids slider out of the sugar limits both ways', () => {
    const { evaporator, cooling, filler, recipe } = plantConfig.scm;
    const inside = (value: number, { min, max }: { min: number; max: number }) => value >= min && value <= max;
    expect(inside(evaporator.solidsPct, SETPOINT_RANGES.scmSolidsPct)).toBe(true);
    expect(inside(cooling.seedPct, SETPOINT_RANGES.scmSeedPct)).toBe(true);
    expect(inside(filler.rateCansPerH, SETPOINT_RANGES.scmRateCansPerH)).toBe(true);
    const { min, max } = solidsWindowPct(recipe);
    expect(SETPOINT_RANGES.scmSolidsPct.min).toBeLessThan(min);
    expect(SETPOINT_RANGES.scmSolidsPct.max).toBeGreaterThan(max);
    // The canning rate stays within what both machines do: the filler up to 300 cans a minute, the seamer from 175.
    expect(SETPOINT_RANGES.scmRateCansPerH).toEqual({ min: 175 * 60, max: 300 * 60 });
  });
});

describe('checkPlantConfig refuses a condensed milk block', () => {
  it('that is missing', () => {
    const config = copyConfig() as Partial<PlantConfig>;
    delete config.scm;
    expect(checkPlantConfig(config as PlantConfig)).toEqual([expect.stringMatching(/^scm is missing/)]);
  });

  it.each(SCM_NUMBER_KEYS.map((key) => [key]))('without scm.%s, naming the key', (key) => {
    expect(problemsWith(key, undefined)).toContain(`scm.${key} is missing`);
  });

  it.each([
    ['evaporator.solidsPct', 73.5, /must be the recipe's own total solids/],
    ['recipe.sugarPct', 60, /sugar ratio of/],
    ['recipe.milkSnfPct', 21, /nothing to concentrate/],
    ['recipe.syrupPct', 40, /syrupPct must lie between sugarPct and 100/],
    ['recipe.fatPct', 9.6, /needs milk richer than the raw milk/],
    ['recipe.sugarRatioMinPct', 65, /sugarRatioMinPct must be below sugarRatioMaxPct/],
    ['recipe.lactoseOfSnfFrac', 1.5, /lactoseOfSnfFrac must lie in 0–1/],
    ['silo.tankerBelowFrac', 0.7, /would overfill the silo/],
    ['silo.tankerUnloadLph', 14_000, /must exceed the raw milk the evaporator draws/],
    ['silo.startFrac', 1.1, /silo.startFrac must lie in 0–1/],
    ['sugar.deliveryBelowFrac', 0.7, /would overfill the sugar silo/],
    ['sugar.deliveryKgPerH', 2_700, /must exceed the sugar the evaporator draws/],
    ['forewarm.preheatC', 72, /preheatC < toEvaporatorC < tempC/],
    ['evaporator.effectsC', [70], /at least two temperatures/],
    ['evaporator.effectsC', [70, 71, 60], /must fall from one effect to the next/],
    ['evaporator.effectsC', [75, 65, 60], /must not be hotter than forewarm.toEvaporatorC/],
    ['evaporator.syrupEffect', 4, /syrupEffect must be one of the effects/],
    ['evaporator.syrupEffect', 1.5, /syrupEffect must be a whole number/],
    ['evaporator.lagS', 0, /lagS must be greater than 0/],
    ['cooling.seedC', 61, /seedC must be below the last effect's temperature/],
    ['cooling.seedPct', 0.2, /seedPct must lie in the scmSeedPct set point's range/],
    ['cooling.seedUm', 12, /every crystal is felt/],
    ['cooling.finalLactoseGPer100G', 41, /or none crystallizes/],
    ['tanks.coldC', 31, /coldC must be below cooling.seedC/],
    ['tanks.count', 3.5, /tanks.count must be a whole number/],
    ['tanks.readyFrac', 1, /readyFrac must lie between 0 and 1/],
    ['filler.pistons', 0, /filler.pistons must be greater than 0/],
    ['filler.boreMm', 45, /more than maxStrokeMm/],
    ['filler.fill.underBelowG', 399, /underBelowG < targetG < overAboveG/],
    ['filler.nominalG', 399, /nominalG must lie between/],
    ['filler.rateCansPerH', 20_000, /rateCansPerH must lie in the scmRateCansPerH set point's range/],
    ['seamer.seam.coverHookMm', 1.8, /must lie between minOverlapPct and 100/],
    ['seamer.seam.tightnessPct', 65, /tightnessPct must lie between minTightnessPct and 100/],
    ['seamer.visualEveryS', 20_000, /visualEveryS must not exceed teardownEveryS/],
    ['supply.refillS', 400, /run out before the refill comes/],
    ['supply.refillBelowFrac', 1, /refillBelowFrac must lie between 0 and 1/],
    ['canningClean.atS', 84_000, /must end within the day/],
    ['store.holdDays', 400, /holdDays must be shorter than the shelf life/],
    ['store.positions', 20, /at least a truck's load/],
    ['store.palletsPerTruck', 21.5, /palletsPerTruck must be a whole number/],
    ['cooling.seedUm', Number.NaN, /seedUm must be a finite number/],
  ])('with scm.%s at %s', (path, value, message) => {
    expect(problemsWith(path, value)).toContainEqual(expect.stringMatching(message));
  });

  it('leaves the shipped config untouched', () => {
    problemsWith('cooling.seedPct', 0.2);
    expect(plantConfig.scm.cooling.seedPct).toBe(0.05);
  });
});

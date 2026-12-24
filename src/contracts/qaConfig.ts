import type { PlantConfig } from './config';

/**
 * Limits of the QA walk's checks (schema 16, phase 33, D41) that no model uses, so no other block has them: what a law,
 * the yogurt line's SOP or the handbook allows, or a sim assumption. A check whose limit the model already keeps (the
 * divert limits, the checkweighers', the seam's) reads it from its own block.
 */
export interface QaConfig {
  /** Raw milk is cooled to this or less and kept there until it is processed (Regulation (EC) 853/2004, Annex III, Section IX). */
  rawMilkMaxC: number;
  /** The least fat of standardized whole milk (Regulation (EU) 1308/2013, Annex VII, Part IV). */
  wholeMilkMinFatPct: number;
  /** How far the preheater's outlet may stray from preheating.preheatTempC (sim assumption). */
  preheatTolC: number;
  /** The warmest the UHT cooler may send milk to the aseptic tank: no warmer than the store, warehouse.tempC (sim assumption). */
  coolerMaxC: number;
  /** The most packs the seal check may throw out before a filler's sealing is looked at, and how many packs it takes to judge (sim assumptions). */
  packRejectMaxFrac: number;
  packsJudgedFrom: number;
  /** How many cups or cans of a batch it takes to judge their average weight: over fewer, chance alone could fail it (sim assumption). */
  fillsJudgedFrom: number;
  /** How far the yogurt mix's fat and solids-not-fat may stray from its recipe (sim assumption). */
  yogurtMixTolPct: number;
  /** The incubation's temperatures (the yogurt SOP, step 5) and the pH a stirred tank ends at (step 6). */
  fermentMinC: number;
  fermentMaxC: number;
  stirredPhMin: number;
  stirredPhMax: number;
  /** What the yogurt cooler cools to (the yogurt SOP, step 6B). */
  yogurtCoolerMinC: number;
  yogurtCoolerMaxC: number;
  /** The coolest the sugar syrup may be, so the yeasts in the sugar die (sim assumption). */
  syrupMinC: number;
  /** Where condensed milk is seeded, and where its cans are stored (Dairy Processing Handbook, Condensed milk). */
  seedMinC: number;
  seedMaxC: number;
  canStoreMinC: number;
  canStoreMaxC: number;
}

/** Every number of the block, each of which must be there and finite. */
export const QA_NUMBER_KEYS: readonly (keyof QaConfig)[] = [
  'rawMilkMaxC',
  'wholeMilkMinFatPct',
  'preheatTolC',
  'coolerMaxC',
  'packRejectMaxFrac',
  'packsJudgedFrom',
  'fillsJudgedFrom',
  'yogurtMixTolPct',
  'fermentMinC',
  'fermentMaxC',
  'stirredPhMin',
  'stirredPhMax',
  'yogurtCoolerMinC',
  'yogurtCoolerMaxC',
  'syrupMinC',
  'seedMinC',
  'seedMaxC',
  'canStoreMinC',
  'canStoreMaxC',
];

/** Every problem in the QA block (schema 16): a missing number, a range the wrong way round, or a limit the shipped plant would fail as it opens. */
export function checkQa(config: PlantConfig, fail: (message: string) => void): void {
  const given = (config as Partial<PlantConfig>).qa as unknown;
  if (given === null || typeof given !== 'object') {
    fail('qa is missing: plant.json schema 16 needs the limits of the QA walk\'s checks');
    return;
  }
  let complete = true;
  for (const key of QA_NUMBER_KEYS) {
    const value = (given as Record<string, unknown>)[key];
    if (value === undefined) fail(`qa.${key} is missing`);
    else if (!(typeof value === 'number' && Number.isFinite(value))) fail(`qa.${key} must be a finite number`);
    else continue;
    complete = false;
  }
  if (!complete) return;

  const qa = given as QaConfig;
  const ranges = [
    ['fermentMinC', 'fermentMaxC'],
    ['stirredPhMin', 'stirredPhMax'],
    ['yogurtCoolerMinC', 'yogurtCoolerMaxC'],
    ['seedMinC', 'seedMaxC'],
    ['canStoreMinC', 'canStoreMaxC'],
  ] as const;
  for (const [min, max] of ranges) if (!(qa[min] < qa[max])) fail(`qa.${min} must be below qa.${max}`);
  if (!(qa.packRejectMaxFrac < 1)) fail('qa.packRejectMaxFrac must lie in 0–1');
  for (const key of ['packsJudgedFrom', 'fillsJudgedFrom'] as const) {
    if (!(Number.isInteger(qa[key]) && qa[key] > 0)) fail(`qa.${key} must be a whole number greater than 0`);
  }

  // The plant's own settings must keep the limits, or a check would fail on a plant that runs as it should.
  const { yogurt, scm } = config;
  const within = (value: number | undefined, min: number, max: number, message: string): void => {
    if (value !== undefined && !(value >= min && value <= max)) fail(message);
  };
  within(config.standardization.siloTempC, 0, qa.rawMilkMaxC, 'qa.rawMilkMaxC must be at least standardization.siloTempC');
  within(config.product.fatPct, qa.wholeMilkMinFatPct, 100, 'qa.wholeMilkMinFatPct must not exceed product.fatPct');
  within(config.flashCooling.coolerTempC, 0, qa.coolerMaxC, 'qa.coolerMaxC must be at least flashCooling.coolerTempC');
  within(config.fillers.rejectFrac, 0, qa.packRejectMaxFrac, 'qa.packRejectMaxFrac must be at least fillers.rejectFrac');
  within(yogurt?.ferment?.tempC, qa.fermentMinC, qa.fermentMaxC, 'yogurt.ferment.tempC must lie in qa.fermentMinC–fermentMaxC');
  within(yogurt?.ferment?.endPh, qa.stirredPhMin, qa.stirredPhMax, 'yogurt.ferment.endPh must lie in qa.stirredPhMin–stirredPhMax');
  within(yogurt?.cooling?.outletC, qa.yogurtCoolerMinC, qa.yogurtCoolerMaxC, 'yogurt.cooling.outletC must lie in qa.yogurtCoolerMinC–yogurtCoolerMaxC');
  within(scm?.sugar?.syrupC, qa.syrupMinC, 100, 'qa.syrupMinC must not exceed scm.sugar.syrupC');
  within(scm?.cooling?.seedC, qa.seedMinC, qa.seedMaxC, 'scm.cooling.seedC must lie in qa.seedMinC–seedMaxC');
  within(scm?.store?.tempC, qa.canStoreMinC, qa.canStoreMaxC, 'scm.store.tempC must lie in qa.canStoreMinC–canStoreMaxC');
}

// plant.json schema 16 (phase 33, D41): the limits of the QA walk's checks, key by key. checkPlantConfig refuses a
// missing key, a range the wrong way round, and a limit the plant's own settings would fail.
import { describe, expect, it } from 'vitest';
import { checkPlantConfig, QA_NUMBER_KEYS, type PlantConfig } from '../../src/contracts';
import { copyConfig, plantConfig } from '../helpers/plantConfig';

/** The shipped config with one key of its qa block changed, or taken out with undefined. */
function problemsWith(key: string, value: unknown): string[] {
  const config = copyConfig();
  const qa = config.qa as unknown as Record<string, unknown>;
  if (value === undefined) delete qa[key];
  else qa[key] = value;
  return checkPlantConfig(config);
}

describe('plant.json\'s qa block (schema 16)', () => {
  it('holds D41\'s limits', () => {
    expect(plantConfig.qa).toEqual({
      // Regulation (EC) 853/2004, Annex III, Section IX, Chapter II; Regulation (EU) 1308/2013, Annex VII, Part IV.
      rawMilkMaxC: 6,
      wholeMilkMinFatPct: 3.5,
      // Sim assumptions.
      preheatTolC: 5,
      coolerMaxC: 25,
      packRejectMaxFrac: 0.005,
      packsJudgedFrom: 1_000,
      fillsJudgedFrom: 100,
      yogurtMixTolPct: 0.1,
      syrupMinC: 80,
      // The yogurt SOP's steps 5, 6 and 6B.
      fermentMinC: 41,
      fermentMaxC: 43,
      stirredPhMin: 4.5,
      stirredPhMax: 4.65,
      yogurtCoolerMinC: 15,
      yogurtCoolerMaxC: 20,
      // The Dairy Processing Handbook's chapter on condensed milk.
      seedMinC: 30,
      seedMaxC: 35,
      canStoreMinC: 15,
      canStoreMaxC: 25,
    });
  });

  it('leaves the plant\'s own settings room (H150)', () => {
    const { qa, scm, yogurt } = plantConfig;
    expect(plantConfig.standardization.siloTempC).toBeLessThanOrEqual(qa.rawMilkMaxC);
    expect(plantConfig.product.fatPct).toBeGreaterThanOrEqual(qa.wholeMilkMinFatPct);
    expect(plantConfig.flashCooling.coolerTempC).toBeLessThanOrEqual(qa.coolerMaxC);
    expect(plantConfig.fillers.rejectFrac).toBeLessThanOrEqual(qa.packRejectMaxFrac);
    expect(scm.sugar.syrupC).toBeGreaterThanOrEqual(qa.syrupMinC);
    const between = [
      [qa.fermentMinC, yogurt.ferment.tempC, qa.fermentMaxC],
      [qa.stirredPhMin, yogurt.ferment.endPh, qa.stirredPhMax],
      [qa.yogurtCoolerMinC, yogurt.cooling.outletC, qa.yogurtCoolerMaxC],
      [qa.seedMinC, scm.cooling.seedC, qa.seedMaxC],
      [qa.canStoreMinC, scm.store.tempC, qa.canStoreMaxC],
    ];
    expect(between).toEqual([
      [41, 43, 43],
      [4.5, 4.55, 4.65],
      [15, 18, 20],
      [30, 30, 35],
      [15, 20, 25],
    ]);
    for (const [min, value, max] of between) expect(value >= min && value <= max).toBe(true);
  });

  it('lists every key of the block', () => {
    expect([...QA_NUMBER_KEYS].sort()).toEqual(Object.keys(plantConfig.qa).sort());
  });

  it('is the only block no model reads: the cooler\'s limit is the store\'s own temperature', () => {
    expect(plantConfig.qa.coolerMaxC).toBe(plantConfig.warehouse.tempC);
  });
});

describe('how many it takes to judge (H151)', () => {
  const { fillers, qa, scm, yogurt } = plantConfig;
  /** The chance of more than `most` faulty ones among `count`, each faulty with the chance `share`. */
  const moreThan = (most: number, count: number, share: number): number => {
    let one = (1 - share) ** count;
    let upTo = one;
    for (let i = 1; i <= most; i++) {
      one *= ((count - i + 1) / i) * (share / (1 - share));
      upTo += one;
    }
    return 1 - upTo;
  };

  it('packs: from 1,000 on, a filler that runs as it should is seldom out by chance', () => {
    const most = Math.floor(qa.packRejectMaxFrac * qa.packsJudgedFrom);
    expect(most).toBe(5);
    expect(100 * moreThan(most, qa.packsJudgedFrom, fillers.rejectFrac)).toBeCloseTo(1.65, 2);
    expect(100 * moreThan(2, 500, fillers.rejectFrac)).toBeCloseTo(8.0, 1);
  });

  it('cups and cans: the average of 100 strays far less than it lies over the label', () => {
    const standardErrors = ({ targetG, sigmaG }: { targetG: number; sigmaG: number }, labelG: number): number => (targetG - labelG) / (sigmaG / Math.sqrt(qa.fillsJudgedFrom));
    expect(standardErrors(yogurt.p8.fill, yogurt.p8.cupG)).toBeCloseTo(20, 6);
    expect(standardErrors(scm.filler.fill, scm.filler.nominalG)).toBeCloseTo(7.8, 1);
  });
});

describe('checkPlantConfig refuses a qa block', () => {
  it('that is missing', () => {
    const config = copyConfig() as Partial<PlantConfig>;
    delete config.qa;
    expect(checkPlantConfig(config as PlantConfig)).toEqual([expect.stringMatching(/^qa is missing/)]);
  });

  it.each(QA_NUMBER_KEYS.map((key) => [key]))('without qa.%s, naming the key', (key) => {
    expect(problemsWith(key, undefined)).toEqual([`qa.${key} is missing`]);
  });

  it.each([
    ['fermentMaxC', 40, /fermentMinC must be below qa.fermentMaxC/],
    ['stirredPhMin', 4.7, /stirredPhMin must be below qa.stirredPhMax/],
    ['yogurtCoolerMinC', 21, /yogurtCoolerMinC must be below qa.yogurtCoolerMaxC/],
    ['seedMaxC', 29, /seedMinC must be below qa.seedMaxC/],
    ['canStoreMaxC', 14, /canStoreMinC must be below qa.canStoreMaxC/],
    ['packRejectMaxFrac', 1, /packRejectMaxFrac must lie in 0–1/],
    ['packsJudgedFrom', 0, /packsJudgedFrom must be a whole number greater than 0/],
    ['packsJudgedFrom', 10.5, /packsJudgedFrom must be a whole number/],
    ['fillsJudgedFrom', 0, /fillsJudgedFrom must be a whole number greater than 0/],
    ['rawMilkMaxC', 3, /rawMilkMaxC must be at least standardization.siloTempC/],
    ['wholeMilkMinFatPct', 3.6, /wholeMilkMinFatPct must not exceed product.fatPct/],
    ['coolerMaxC', 19, /coolerMaxC must be at least flashCooling.coolerTempC/],
    ['packRejectMaxFrac', 0.001, /packRejectMaxFrac must be at least fillers.rejectFrac/],
    ['fermentMaxC', 42, /ferment.tempC must lie in/],
    ['stirredPhMin', 4.6, /ferment.endPh must lie in/],
    ['yogurtCoolerMinC', 19, /cooling.outletC must lie in/],
    ['syrupMinC', 90, /syrupMinC must not exceed scm.sugar.syrupC/],
    ['seedMinC', 31, /cooling.seedC must lie in/],
    ['canStoreMaxC', 19, /store.tempC must lie in/],
    ['preheatTolC', -1, /qa.preheatTolC is negative/],
    ['rawMilkMaxC', Number.NaN, /rawMilkMaxC must be a finite number/],
  ])('with qa.%s at %s', (key, value, message) => {
    expect(problemsWith(key, value)).toContainEqual(expect.stringMatching(message));
  });

  it('leaves the shipped config untouched', () => {
    problemsWith('rawMilkMaxC', 3);
    expect(plantConfig.qa.rawMilkMaxC).toBe(6);
  });
});

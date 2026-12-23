import { SETPOINT_RANGES, type SetpointKey } from './commands';
import type { PlantConfig } from './config';
import { dayToS, mlToMm3, sToH } from './units';

/**
 * The sweetened condensed milk line (phase 32, D34–D38; plan 13): stages 17–22. Every key here is the SCM line's own;
 * the keys outside this block keep their values. Masses are in kilograms: 1 L of condensed milk weighs about 1.3 kg.
 */
export interface ScmConfig {
  /**
   * Stage 17: the line's own raw-milk silo and tanker lane, since the shared bay is taken up by the other two lines
   * (D34): a tanker of tankerL starts unloading at tankerUnloadLph when the silo falls below tankerBelowFrac.
   */
  silo: { capacityL: number; startFrac: number; tempC: number; tankerL: number; tankerBelowFrac: number; tankerUnloadLph: number };
  /** The condensed milk's make-up at its standard total solids, evaporator.solidsPct (D35, H139); the rest is water. */
  recipe: {
    fatPct: number;
    snfPct: number;
    sugarPct: number;
    /** The standardized milk's own solids-not-fat. */
    milkSnfPct: number;
    /** Sugar in the syrup. */
    syrupPct: number;
    /** Lactose, as a share of the milk's solids-not-fat. */
    lactoseOfSnfFrac: number;
    densityKgPerL: number;
    /** The sugar in the condensed milk's water must stay between these, or it does not go forward (H140). */
    sugarRatioMinPct: number;
    sugarRatioMaxPct: number;
  };
  /** Stage 17: the sugar silo, filled by road tanker, and the syrup's temperature. */
  sugar: { siloKg: number; startFrac: number; deliveryKg: number; deliveryBelowFrac: number; deliveryKgPerH: number; syrupC: number };
  /**
   * Stage 18: the forewarming. The effects' vapours bring the milk to preheatC; it is held at tempC for holdS, then
   * gives its heat back to the milk coming in and enters the evaporator at toEvaporatorC. Steam makes up the difference.
   */
  forewarm: { preheatC: number; tempC: number; holdS: number; toEvaporatorC: number };
  /** Stage 18: the falling-film evaporator. */
  evaporator: {
    /** Standardized milk it takes. */
    milkKgPerH: number;
    /** The end point: total solids of the condensed milk (a set point). */
    solidsPct: number;
    /** The milk's temperature in each effect, first to last. */
    effectsC: number[];
    /** The effect the syrup is drawn into, from 1: halfway through (D35). */
    syrupEffect: number;
    /** Live steam per kilogram of water boiled off. */
    steamPerWaterFrac: number;
    /** The outlet's solids follow the set point with this time constant. */
    lagS: number;
    /** Production between two cleans, and the clean. */
    runS: number;
    cleanS: number;
  };
  /** Stage 19: flash cooling to seedC, then the seed: fine lactose of seedUm, dosed at seedPct of the milk (a set point). */
  cooling: {
    seedC: number;
    seedPct: number;
    seedUm: number;
    /** The largest crystals the tongue does not feel (H141). */
    smoothMaxUm: number;
    /** Lactose that stays dissolved per 100 g of water once the milk is cold. */
    finalLactoseGPer100G: number;
  };
  /**
   * Stage 20: the crystallizing tanks. Their jackets cool the milk toward coldC (time constant coolTauS) while its lactose
   * crystallizes toward its end (crystalTauS); a tank is ready once readyFrac of it has, and is rinsed when it is empty.
   */
  tanks: {
    count: number;
    capacityKg: number;
    coldC: number;
    coolTauS: number;
    crystalTauS: number;
    readyFrac: number;
    rinseS: number;
  };
  /** Stage 21: the Elmar rotary piston filler (D36, H143). */
  filler: {
    pistons: number;
    boreMm: number;
    maxStrokeMm: number;
    rateCansPerH: number;
    /** What the can's label says. */
    nominalG: number;
    /** Fill weight, normal around targetG; the checkweigher throws out cans below underBelowG and above overAboveG. */
    fill: { targetG: number; sigmaG: number; underBelowG: number; overAboveG: number };
    /** The share of cans a cylinder that drew air leaves light, by 5–20%. */
    lightCanFrac: number;
  };
  /** Stage 21: the Angelus can seamer (D36, H144). */
  seamer: {
    heads: number;
    /** A look at a can from every head, and a can from every head cut open, each so often while the line runs. */
    visualEveryS: number;
    teardownEveryS: number;
    /** Setting the seaming rolls again after a teardown that failed. */
    repairS: number;
    seam: {
      bodyPlateMm: number;
      coverPlateMm: number;
      heightMm: number;
      bodyHookMm: number;
      coverHookMm: number;
      /** The room left between the seam's five layers, which its thickness adds to them. */
      freeSpaceMm: number;
      tightnessPct: number;
      sigmaMm: number;
      tightnessSigmaPct: number;
      minOverlapPct: number;
      minTightnessPct: number;
    };
  };
  /** Stage 21: the empty cans at the depalletizer and the lids at the seamer; an operator tops up as on P8 (D28). */
  supply: { cans: number; lids: number; refillBelowFrac: number; refillS: number };
  /** Stage 21: the canning line's daily clean, from cleanAtS after midnight. */
  canningClean: { atS: number; durationS: number };
  /** Stage 22: packing and the can store (D37, H145). */
  store: {
    cansPerTray: number;
    traysPerPallet: number;
    tempC: number;
    /** A batch is held until its yeast and mould plates are read. */
    holdDays: number;
    shelfLifeDays: number;
    positions: number;
    palletsPerTruck: number;
    /** A truck is called when a load of released pallets waits; it backs up truckArriveS later and loads in truckLoadS. */
    truckArriveS: number;
    truckLoadS: number;
  };
}

/** Every number of the SCM block (schema 15), each of which must be there and finite, as YOGURT_NUMBER_KEYS. */
export const SCM_NUMBER_KEYS = [
  'silo.capacityL',
  'silo.startFrac',
  'silo.tempC',
  'silo.tankerL',
  'silo.tankerBelowFrac',
  'silo.tankerUnloadLph',
  'recipe.fatPct',
  'recipe.snfPct',
  'recipe.sugarPct',
  'recipe.milkSnfPct',
  'recipe.syrupPct',
  'recipe.lactoseOfSnfFrac',
  'recipe.densityKgPerL',
  'recipe.sugarRatioMinPct',
  'recipe.sugarRatioMaxPct',
  'sugar.siloKg',
  'sugar.startFrac',
  'sugar.deliveryKg',
  'sugar.deliveryBelowFrac',
  'sugar.deliveryKgPerH',
  'sugar.syrupC',
  'forewarm.preheatC',
  'forewarm.tempC',
  'forewarm.holdS',
  'forewarm.toEvaporatorC',
  'evaporator.milkKgPerH',
  'evaporator.solidsPct',
  'evaporator.syrupEffect',
  'evaporator.steamPerWaterFrac',
  'evaporator.lagS',
  'evaporator.runS',
  'evaporator.cleanS',
  'cooling.seedC',
  'cooling.seedPct',
  'cooling.seedUm',
  'cooling.smoothMaxUm',
  'cooling.finalLactoseGPer100G',
  'tanks.count',
  'tanks.capacityKg',
  'tanks.coldC',
  'tanks.coolTauS',
  'tanks.crystalTauS',
  'tanks.readyFrac',
  'tanks.rinseS',
  'filler.pistons',
  'filler.boreMm',
  'filler.maxStrokeMm',
  'filler.rateCansPerH',
  'filler.nominalG',
  'filler.fill.targetG',
  'filler.fill.sigmaG',
  'filler.fill.underBelowG',
  'filler.fill.overAboveG',
  'filler.lightCanFrac',
  'seamer.heads',
  'seamer.visualEveryS',
  'seamer.teardownEveryS',
  'seamer.repairS',
  'seamer.seam.bodyPlateMm',
  'seamer.seam.coverPlateMm',
  'seamer.seam.heightMm',
  'seamer.seam.bodyHookMm',
  'seamer.seam.coverHookMm',
  'seamer.seam.freeSpaceMm',
  'seamer.seam.tightnessPct',
  'seamer.seam.sigmaMm',
  'seamer.seam.tightnessSigmaPct',
  'seamer.seam.minOverlapPct',
  'seamer.seam.minTightnessPct',
  'supply.cans',
  'supply.lids',
  'supply.refillBelowFrac',
  'supply.refillS',
  'canningClean.atS',
  'canningClean.durationS',
  'store.cansPerTray',
  'store.traysPerPallet',
  'store.tempC',
  'store.holdDays',
  'store.shelfLifeDays',
  'store.positions',
  'store.palletsPerTruck',
  'store.truckArriveS',
  'store.truckLoadS',
] as const;

// The SCM keys the model divides by or steps with; zero would stall or divide by zero.
const SCM_POSITIVE_KEYS = [
  'silo.capacityL',
  'silo.tankerL',
  'silo.tankerUnloadLph',
  'recipe.fatPct',
  'recipe.snfPct',
  'recipe.sugarPct',
  'recipe.milkSnfPct',
  'recipe.syrupPct',
  'recipe.lactoseOfSnfFrac',
  'recipe.densityKgPerL',
  'sugar.siloKg',
  'sugar.deliveryKg',
  'sugar.deliveryKgPerH',
  'forewarm.holdS',
  'evaporator.milkKgPerH',
  'evaporator.solidsPct',
  'evaporator.steamPerWaterFrac',
  'evaporator.lagS',
  'evaporator.runS',
  'evaporator.cleanS',
  'cooling.seedPct',
  'cooling.seedUm',
  'tanks.count',
  'tanks.capacityKg',
  'tanks.coolTauS',
  'tanks.crystalTauS',
  'tanks.rinseS',
  'filler.pistons',
  'filler.boreMm',
  'filler.maxStrokeMm',
  'filler.rateCansPerH',
  'filler.nominalG',
  'filler.fill.sigmaG',
  'seamer.heads',
  'seamer.visualEveryS',
  'seamer.teardownEveryS',
  'seamer.repairS',
  'seamer.seam.heightMm',
  'supply.cans',
  'supply.lids',
  'supply.refillS',
  'canningClean.durationS',
  'store.cansPerTray',
  'store.traysPerPallet',
  'store.holdDays',
  'store.shelfLifeDays',
  'store.positions',
  'store.palletsPerTruck',
  'store.truckLoadS',
] as const;

const SCM_INTEGER_KEYS = [
  'evaporator.syrupEffect',
  'tanks.count',
  'filler.pistons',
  'seamer.heads',
  'supply.cans',
  'supply.lids',
  'store.cansPerTray',
  'store.traysPerPallet',
  'store.positions',
  'store.palletsPerTruck',
] as const;

/** Every problem in the SCM block (schema 15); `scm` is what plant.json gave, which may be partial. */
export function checkScm(config: PlantConfig, fail: (message: string) => void): void {
  const given = (config as Partial<PlantConfig>).scm as unknown;
  if (given === null || typeof given !== 'object') {
    fail('scm is missing: plant.json schema 15 needs the condensed milk line\'s block');
    return;
  }
  const at = (path: string): unknown => path.split('.').reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], given);
  let complete = true;
  for (const path of SCM_NUMBER_KEYS) {
    const value = at(path);
    if (value === undefined) {
      fail(`scm.${path} is missing`);
      complete = false;
    } else if (!(typeof value === 'number' && Number.isFinite(value))) {
      fail(`scm.${path} must be a finite number`);
      complete = false;
    }
  }
  for (const path of SCM_POSITIVE_KEYS) {
    const value = at(path);
    if (typeof value === 'number' && !(value > 0)) fail(`scm.${path} must be greater than 0`);
  }
  for (const path of SCM_INTEGER_KEYS) {
    const value = at(path);
    if (typeof value === 'number' && !Number.isInteger(value)) fail(`scm.${path} must be a whole number`);
  }
  const effects = at('evaporator.effectsC');
  if (!(Array.isArray(effects) && effects.length >= 2 && effects.every((c) => typeof c === 'number' && Number.isFinite(c)))) {
    fail('scm.evaporator.effectsC must list at least two temperatures, one an effect');
    complete = false;
  }
  if (!complete) return;

  const { silo, recipe, sugar, forewarm, evaporator, cooling, tanks, filler, seamer, supply, canningClean, store } = given as ScmConfig;
  const inRange = (value: number, key: Exclude<SetpointKey, 'fillerRatePacksPerH'>, path: string): void => {
    const { min, max } = SETPOINT_RANGES[key];
    if (!(value >= min && value <= max)) fail(`scm.${path} must lie in the ${key} set point's range, ${min}–${max}`);
  };
  const fracs = { 'silo.startFrac': silo.startFrac, 'silo.tankerBelowFrac': silo.tankerBelowFrac, 'sugar.startFrac': sugar.startFrac, 'sugar.deliveryBelowFrac': sugar.deliveryBelowFrac, 'recipe.lactoseOfSnfFrac': recipe.lactoseOfSnfFrac };
  for (const [path, value] of Object.entries(fracs)) if (value > 1) fail(`scm.${path} must lie in 0–1`);

  // The recipe (H139): the standard solids are its own, milk and syrup bring them, and water has to boil off.
  const std = config.standardization;
  const dryPct = recipe.fatPct + recipe.snfPct + recipe.sugarPct;
  if (!(dryPct < 100)) fail('scm.recipe: fat, SNF and sugar must leave room for the water');
  if (Math.abs(dryPct - evaporator.solidsPct) > 1e-9) fail('scm.evaporator.solidsPct must be the recipe\'s own total solids: fat, SNF and sugar together');
  if (!(recipe.milkSnfPct < recipe.snfPct)) fail('scm.recipe.milkSnfPct must be below snfPct, or there is nothing to concentrate');
  if (!(recipe.syrupPct > recipe.sugarPct && recipe.syrupPct < 100)) fail('scm.recipe.syrupPct must lie between sugarPct and 100');
  const milkPerKg = recipe.snfPct / recipe.milkSnfPct;
  if (!(recipe.fatPct / milkPerKg < std.rawMilkFatPct)) fail('scm.recipe needs milk richer than the raw milk (standardization.rawMilkFatPct), which cream can only be taken from');
  if (!(recipe.sugarRatioMinPct < recipe.sugarRatioMaxPct)) fail('scm.recipe.sugarRatioMinPct must be below sugarRatioMaxPct');
  const ratioPct = (100 * recipe.sugarPct) / (recipe.sugarPct + 100 - dryPct);
  if (!(ratioPct >= recipe.sugarRatioMinPct && ratioPct <= recipe.sugarRatioMaxPct)) {
    fail(`scm.recipe has a sugar ratio of ${ratioPct.toFixed(2)}%, outside sugarRatioMinPct–sugarRatioMaxPct: the evaporator would never send it on`);
  }
  // A tanker and a sugar delivery called at the threshold must fit, and outpace what the evaporator draws.
  if (silo.tankerBelowFrac * silo.capacityL + silo.tankerL > silo.capacityL) fail('scm.silo: a tanker unloading at tankerBelowFrac would overfill the silo');
  const creamFrac = (std.rawMilkFatPct - recipe.fatPct / milkPerKg) / (std.creamFatPct - recipe.fatPct / milkPerKg);
  if (!(silo.tankerUnloadLph > evaporator.milkKgPerH / (1 - creamFrac))) fail('scm.silo.tankerUnloadLph must exceed the raw milk the evaporator draws, or the silo runs dry');
  if (sugar.deliveryBelowFrac * sugar.siloKg + sugar.deliveryKg > sugar.siloKg) fail('scm.sugar: a delivery at deliveryBelowFrac would overfill the sugar silo');
  if (!(sugar.deliveryKgPerH > (evaporator.milkKgPerH / milkPerKg) * (recipe.sugarPct / 100))) fail('scm.sugar.deliveryKgPerH must exceed the sugar the evaporator draws, or the sugar silo runs dry');

  // Temperatures in the order the milk meets them.
  if (!(silo.tempC < forewarm.preheatC && forewarm.preheatC < forewarm.toEvaporatorC && forewarm.toEvaporatorC < forewarm.tempC)) {
    fail('scm.forewarm needs silo.tempC < preheatC < toEvaporatorC < tempC');
  }
  if (evaporator.effectsC.some((c, i) => i > 0 && !(c < evaporator.effectsC[i - 1]))) fail('scm.evaporator.effectsC must fall from one effect to the next: each boils with the vapour of the one before');
  if (!(evaporator.effectsC[0] <= forewarm.toEvaporatorC)) fail('scm.evaporator: the first effect must not be hotter than forewarm.toEvaporatorC');
  if (!(evaporator.syrupEffect >= 1 && evaporator.syrupEffect <= evaporator.effectsC.length)) fail('scm.evaporator.syrupEffect must be one of the effects');
  if (!(cooling.seedC < evaporator.effectsC[evaporator.effectsC.length - 1])) fail('scm.cooling.seedC must be below the last effect\'s temperature');
  if (!(tanks.coldC < cooling.seedC)) fail('scm.tanks.coldC must be below cooling.seedC');
  inRange(evaporator.solidsPct, 'scmSolidsPct', 'evaporator.solidsPct');

  // The crystals (H141): some lactose has to come out of solution, and the seed must be finer than the limit.
  inRange(cooling.seedPct, 'scmSeedPct', 'cooling.seedPct');
  if (!(cooling.seedUm < cooling.smoothMaxUm)) fail('scm.cooling.seedUm must be below smoothMaxUm, or every crystal is felt');
  const lactoseGPer100G = (recipe.snfPct * recipe.lactoseOfSnfFrac * 100) / (100 - dryPct);
  if (!(cooling.finalLactoseGPer100G > 0 && cooling.finalLactoseGPer100G < lactoseGPer100G)) fail('scm.cooling.finalLactoseGPer100G must be below the lactose in the milk\'s water, or none crystallizes');
  if (!(tanks.readyFrac > 0 && tanks.readyFrac < 1)) fail('scm.tanks.readyFrac must lie between 0 and 1: the last of the lactose never quite comes out');

  // The Elmar filler (H143): the target's volume must fit a piston's stroke.
  const { fill } = filler;
  if (!(fill.underBelowG < fill.targetG && fill.targetG < fill.overAboveG)) fail('scm.filler.fill needs underBelowG < targetG < overAboveG');
  if (!(fill.underBelowG <= filler.nominalG && filler.nominalG <= fill.targetG)) fail('scm.filler.nominalG must lie between fill.underBelowG and fill.targetG');
  if (!(filler.lightCanFrac < 1)) fail('scm.filler.lightCanFrac must lie in 0–1');
  const strokeMm = mlToMm3(fill.targetG / recipe.densityKgPerL) / (Math.PI * (filler.boreMm / 2) ** 2);
  if (!(strokeMm <= filler.maxStrokeMm)) fail(`scm.filler needs a stroke of ${strokeMm.toFixed(1)} mm for fill.targetG, more than maxStrokeMm`);
  inRange(filler.rateCansPerH, 'scmRateCansPerH', 'filler.rateCansPerH');

  // The Angelus seamer (H144): the seam it is set for must pass its own checks.
  const { seam } = seamer;
  const inside = seam.heightMm - 2 * seam.coverPlateMm - seam.bodyPlateMm;
  const overlapPct = (100 * (seam.bodyHookMm + seam.coverHookMm + seam.coverPlateMm - seam.heightMm)) / inside;
  if (!(inside > 0 && overlapPct > seam.minOverlapPct && overlapPct <= 100)) fail(`scm.seamer.seam overlaps by ${overlapPct.toFixed(1)}%, which must lie between minOverlapPct and 100`);
  if (!(seam.tightnessPct > seam.minTightnessPct && seam.tightnessPct <= 100)) fail('scm.seamer.seam.tightnessPct must lie between minTightnessPct and 100');
  if (!(seamer.visualEveryS <= seamer.teardownEveryS)) fail('scm.seamer.visualEveryS must not exceed teardownEveryS');

  // Supplies: the operator called at refillBelowFrac must come before they run out at the top rate.
  if (!(supply.refillBelowFrac > 0 && supply.refillBelowFrac < 1)) fail('scm.supply.refillBelowFrac must lie between 0 and 1');
  if (!(supply.refillBelowFrac * Math.min(supply.cans, supply.lids) > SETPOINT_RANGES.scmRateCansPerH.max * sToH(supply.refillS))) {
    fail('scm.supply: at the top rate the cans or lids run out before the refill comes (refillBelowFrac, refillS)');
  }
  if (!(canningClean.atS + canningClean.durationS <= dayToS(1))) fail('scm.canningClean must end within the day it starts');

  if (!(store.holdDays < store.shelfLifeDays)) fail('scm.store.holdDays must be shorter than the shelf life');
  if (!(store.positions >= store.palletsPerTruck)) fail('scm.store.positions must hold at least a truck\'s load (palletsPerTruck)');
}

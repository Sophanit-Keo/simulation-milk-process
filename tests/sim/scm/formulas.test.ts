// The condensed milk formulas (src/sim/scm/formulas.ts) against the hand calculations H139–H146
// (plan/hand-calculations.md, "Phase 32: the condensed milk line"). Each expected value is worked by hand; the test
// never recomputes it with the same formula. Only `process` changes an expected value here, with a source.
import { describe, expect, it } from 'vitest';
import { gToKg, hToS, sToH } from '../../../src/contracts';
import { boilerGasKw, steamLph } from '../../../src/sim/liquid/stageModels';
import {
  crystallizedAtFullFrac,
  crystallizingFrac,
  crystalsPct,
  crystalUm,
  densityKgPerL,
  effectSolidsPct,
  evaporatorFlows,
  feedSolidsPct,
  lactoseGPer100G,
  leftAtFullFrac,
  machineRpm,
  ratioInLimits,
  recipeMix,
  seamOverlapPct,
  seamThicknessMm,
  solidsAtRatioPct,
  solidsWindowPct,
  strokeMm,
  sugarRatioPct,
  timeToReadyS,
} from '../../../src/sim/scm/formulas';
import { surplusCreamFrac } from '../../../src/sim/formulas';
import { expectWithin } from '../../helpers/expectWithin';
import { plantConfig } from '../../helpers/plantConfig';

const { recipe, evaporator, forewarm, cooling, tanks, filler, seamer, store } = plantConfig.scm;

describe('H139: what makes a kilogram of condensed milk', () => {
  it('2.3333 kg of milk standardized to 3.5143% fat and 0.7000 kg of 65% syrup, less 2.0333 kg of water', () => {
    const mix = recipeMix(recipe);
    expectWithin(mix.milkKg, 2.3333, 1e-4);
    expectWithin(mix.syrupKg, 0.7, 1e-9);
    expectWithin(mix.waterKg, 2.0333, 1e-4);
    expectWithin(mix.milkFatPct, 3.5143, 1e-4);
  });

  it('14,000 kg/h of milk gives 6,000 kg/h of condensed milk with 4,200 of syrup, 2,730 of it sugar, and boils off 12,200 of water', () => {
    const flows = evaporatorFlows(recipe, evaporator.milkKgPerH, evaporator.solidsPct);
    expectWithin(flows.scmKgPerH, 6_000, 1e-6);
    expectWithin(flows.syrupKgPerH, 4_200, 1e-6);
    expectWithin(flows.sugarKgPerH, 2_730, 1e-6);
    expectWithin(flows.waterKgPerH, 12_200, 1e-6);
  });

  it('that milk takes 14,188.9 L/h of raw milk, 188.9 of it cream', () => {
    const { rawMilkFatPct, creamFatPct } = plantConfig.standardization;
    const rawLph = evaporator.milkKgPerH / (1 - surplusCreamFrac(rawMilkFatPct, recipeMix(recipe).milkFatPct, creamFatPct));
    expectWithin(rawLph, 14_188.9, 0.05);
    expectWithin(rawLph - evaporator.milkKgPerH, 188.9, 0.05);
  });

  it('milk and syrup together start at 24.396% solids; the three effects bring them to 17.215, 44.106 and 74%, the syrup joining in the second', () => {
    expectWithin(feedSolidsPct(recipe), 24.396, 1e-3);
    const effects = effectSolidsPct(recipe, evaporator.solidsPct, evaporator.effectsC.length, evaporator.syrupEffect);
    expect(effects).toHaveLength(3);
    expectWithin(effects[0], 17.215, 1e-3);
    expectWithin(effects[1], 44.106, 1e-3);
    expectWithin(effects[2], 74, 1e-9);
  });

  it('a thicker end point makes less of it from the same dry matter: 5,842.1 kg/h at 76%', () => {
    // 4,440 kg/h of dry matter ÷ 0.76.
    expectWithin(evaporatorFlows(recipe, evaporator.milkKgPerH, 76).scmKgPerH, 5_842.1, 0.05);
  });
});

describe('H140: the sugar in its water', () => {
  it.each([
    [72, 61.257],
    [73, 62.44],
    [74, 63.636],
    [75, 64.846],
    [76, 66.068],
  ])('at %s% total solids it is %s%', (solidsPct, ratioPct) => {
    expectWithin(sugarRatioPct(recipe, solidsPct), ratioPct, 1e-3);
  });

  it('stays within 62.5–64.5% from 73.0503 to 74.7153% total solids', () => {
    const { min, max } = solidsWindowPct(recipe);
    expectWithin(min, 73.0503, 1e-4);
    expectWithin(max, 74.7153, 1e-4);
    expectWithin(solidsAtRatioPct(recipe, 63.636), 74, 1e-3);
    expect([73, 73.1, 74, 74.7, 74.8].map((solidsPct) => ratioInLimits(recipe, solidsPct))).toEqual([false, true, true, true, false]);
  });
});

describe('H141: the lactose crystals', () => {
  it('40.210 g of lactose per 100 g of water: 75.13% of it comes out as 8.2678% of the milk in crystals', () => {
    expectWithin(lactoseGPer100G(recipe, 74), 40.21, 1e-3);
    expectWithin(100 * crystallizingFrac(recipe, 74, cooling.finalLactoseGPer100G), 75.13, 5e-3);
    expectWithin(crystalsPct(recipe, 74, cooling.finalLactoseGPer100G, 1), 8.2678, 1e-4);
  });

  it.each([
    [0.01, 15.962, 15.692],
    [0.02, 12.674, 12.46],
    [0.04, 10.068, 9.898],
    [0.05, 9.35, 9.192],
    [0.1, 7.436, 7.311],
  ])('a seed of %s% grows to %s µm, %s µm when the tank is ready', (seedPct, endUm, readyUm) => {
    expectWithin(crystalUm(cooling.seedUm, seedPct, crystalsPct(recipe, 74, cooling.finalLactoseGPer100G, 1)), endUm, 1e-3);
    expectWithin(crystalUm(cooling.seedUm, seedPct, crystalsPct(recipe, 74, cooling.finalLactoseGPer100G, tanks.readyFrac)), readyUm, 1e-3);
  });

  it('at the default seed they stay under the 10 µm the tongue feels, at four fifths of it they do not', () => {
    const endUm = (seedPct: number): number => crystalUm(cooling.seedUm, seedPct, crystalsPct(recipe, 74, cooling.finalLactoseGPer100G, 1));
    expect(endUm(cooling.seedPct)).toBeLessThan(cooling.smoothMaxUm);
    expect(endUm(0.04)).toBeGreaterThan(cooling.smoothMaxUm);
  });
});

describe('H142: a crystallizing tank', () => {
  it('fills in 5 h, its lactose 51.33% crystallized and its milk at 21.472 °C, and is ready 24,576 s after', () => {
    const fillS = hToS(tanks.capacityKg / 6_000);
    expectWithin(sToH(fillS), 5, 1e-9);
    const doneFrac = crystallizedAtFullFrac(fillS, tanks.crystalTauS);
    expectWithin(100 * doneFrac, 51.33, 5e-3);
    expectWithin(tanks.coldC + (cooling.seedC - tanks.coldC) * leftAtFullFrac(fillS, tanks.coolTauS), 21.472, 1e-3);
    expectWithin(timeToReadyS(doneFrac, tanks.readyFrac, tanks.crystalTauS), 24_576.2, 0.1);
  });

  it('is ready at once past its share', () => {
    expect(timeToReadyS(0.97, tanks.readyFrac, tanks.crystalTauS)).toBe(0);
  });
});

describe('H143: the Elmar filler', () => {
  it('turns at 15 a minute for 12,600 cans/h, a turn every 4 s, and the Angelus seamer beside it at 35', () => {
    expectWithin(machineRpm(filler.rateCansPerH, filler.pistons), 15, 1e-9);
    expectWithin(machineRpm(filler.rateCansPerH, seamer.heads), 35, 1e-9);
    expectWithin(hToS(filler.pistons / filler.rateCansPerH), 4, 1e-9);
  });

  it('pushes out 398 g, 306.154 mL, with a stroke of 79.895 mm of its 152.4', () => {
    expectWithin(filler.fill.targetG / recipe.densityKgPerL, 306.154, 1e-3);
    expectWithin(strokeMm(filler.fill.targetG, recipe.densityKgPerL, filler.boreMm), 79.895, 1e-3);
  });

  it('draws 5,014.8 kg/h, so a tank lasts it 5.982 h', () => {
    const drawKgPerH = filler.rateCansPerH * gToKg(filler.fill.targetG);
    expectWithin(drawKgPerH, 5_014.8, 1e-6);
    expectWithin(tanks.capacityKg / drawKgPerH, 5.982, 1e-3);
  });

  it.each([
    [73.05, 1.29501],
    [74, 1.3],
    [74.72, 1.30381],
  ])('at %s% total solids the milk weighs %s kg/L', (solidsPct, density) => {
    expectWithin(densityKgPerL(recipe, solidsPct), density, 1e-5);
  });
});

describe('H144: the Angelus seamer\'s double seam', () => {
  const { seam } = seamer;
  it('is 1.14 mm thick, its hooks overlapping by 1.51 mm, 64.530% of its inside length', () => {
    expectWithin(seamThicknessMm(seam), 1.14, 1e-9);
    expectWithin(seamOverlapPct(seam, seam.heightMm, seam.bodyHookMm, seam.coverHookMm), 64.53, 1e-3);
  });

  it('a cover hook 0.25 mm short leaves 53.846%, under the 55% limit', () => {
    // (2.15 + 1.85 + 0.21 − 2.95) ÷ (2.95 − 0.42 − 0.19) = 1.26 ÷ 2.34.
    expectWithin(seamOverlapPct(seam, seam.heightMm, seam.bodyHookMm, seam.coverHookMm - 0.25), 53.846, 1e-3);
    expect(seam.minOverlapPct).toBe(55);
  });
});

describe('H145: trays and pallets', () => {
  it('24 cans to a tray and 96 trays to a pallet: 2,304 cans, 917.0 kg of condensed milk', () => {
    const cans = store.cansPerTray * store.traysPerPallet;
    expect(cans).toBe(2_304);
    expectWithin(cans * gToKg(filler.fill.targetG), 917, 0.05);
  });
});

describe('H146: the steam', () => {
  it('1,586.0 kg/h for the water boiled off and 124.09 to top up the forewarming: 1,710.1, 1,325.4 kW of gas', () => {
    const boilKgPerH = 12_200 * evaporator.steamPerWaterFrac;
    const forewarmKgPerH = steamLph(plantConfig, evaporator.milkKgPerH, forewarm.preheatC, forewarm.toEvaporatorC);
    expectWithin(boilKgPerH, 1_586, 1e-6);
    expectWithin(forewarmKgPerH, 124.09, 5e-3);
    expectWithin(boilerGasKw(plantConfig, boilKgPerH + forewarmKgPerH), 1_325.4, 0.05);
  });
});

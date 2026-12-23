// The condensed milk line's formulas (phase 32, D35–D37), as pure functions, with the expected values of H139–H146 in
// plan/hand-calculations.md. The live line (scmLine.ts) and its view build on them. Unit conversions go through
// units.ts (D6). Masses are in kilograms; only the milk counts a litre as a kilogram (D13).
import { fracToPct, hToS, mlToMm3, pctToFrac, sToMin, type ScmConfig } from '../../contracts';

type Recipe = ScmConfig['recipe'];

/** The recipe's own total solids: fat, solids-not-fat and sugar. */
const standardSolidsPct = (recipe: Recipe): number => recipe.fatPct + recipe.snfPct + recipe.sugarPct;

/** What makes a kilogram of condensed milk at the recipe's total solids (H139). */
export interface ScmRecipeMix {
  /** Standardized milk and sugar syrup in, water boiled off. */
  milkKg: number;
  syrupKg: number;
  waterKg: number;
  /** The fat the milk is standardized to, so the condensed milk ends up with the recipe's. */
  milkFatPct: number;
}

/** H139: the milk's solids-not-fat and the syrup's sugar set how much of each; the rest of their weight is boiled off. */
export function recipeMix(recipe: Recipe): ScmRecipeMix {
  const milkKg = recipe.snfPct / recipe.milkSnfPct;
  const syrupKg = recipe.sugarPct / recipe.syrupPct;
  return { milkKg, syrupKg, waterKg: milkKg + syrupKg - 1, milkFatPct: recipe.fatPct / milkKg };
}

/** The evaporator's flows, per hour. */
export interface ScmFlows {
  milkKgPerH: number;
  syrupKgPerH: number;
  sugarKgPerH: number;
  scmKgPerH: number;
  waterKgPerH: number;
}

/** H139: the flows for milkKgPerH of milk boiled down to solidsPct. The dry matter stays; the end point sets the water. */
export function evaporatorFlows(recipe: Recipe, milkKgPerH: number, solidsPct: number): ScmFlows {
  const mix = recipeMix(recipe);
  const standardKgPerH = milkKgPerH / mix.milkKg;
  const syrupKgPerH = standardKgPerH * mix.syrupKg;
  const scmKgPerH = (standardKgPerH * standardSolidsPct(recipe)) / solidsPct;
  return {
    milkKgPerH,
    syrupKgPerH,
    sugarKgPerH: syrupKgPerH * pctToFrac(recipe.syrupPct),
    scmKgPerH,
    waterKgPerH: milkKgPerH + syrupKgPerH - scmKgPerH,
  };
}

/** The milk's and the syrup's solids together, before any water is boiled off: what the evaporator starts from. */
export function feedSolidsPct(recipe: Recipe): number {
  const { milkKg, syrupKg } = recipeMix(recipe);
  return standardSolidsPct(recipe) / (milkKg + syrupKg);
}

/**
 * Total solids of the milk leaving each effect (H139): the effects boil off equal shares of the water, and the syrup is
 * drawn into effect `syrupEffect` (from 1).
 */
export function effectSolidsPct(recipe: Recipe, solidsPct: number, effects: number, syrupEffect: number): number[] {
  const mix = recipeMix(recipe);
  const flows = evaporatorFlows(recipe, mix.milkKg, solidsPct);
  let massKg = mix.milkKg;
  let dryKg = pctToFrac(recipe.fatPct + recipe.snfPct);
  return Array.from({ length: effects }, (_, i) => {
    if (i + 1 === syrupEffect) {
      massKg += mix.syrupKg;
      dryKg += pctToFrac(recipe.sugarPct);
    }
    massKg -= flows.waterKgPerH / effects;
    return fracToPct(dryKg / massKg);
  });
}

/** Sugar in the condensed milk's water at its total solids (H140): what keeps it, sugar ÷ (sugar + water). */
export function sugarRatioPct(recipe: Recipe, solidsPct: number): number {
  const sugarPct = (solidsPct * recipe.sugarPct) / standardSolidsPct(recipe);
  return fracToPct(sugarPct / (sugarPct + 100 - solidsPct));
}

/** The total solids at which the sugar ratio is ratioPct (H140): sugarRatioPct turned round. */
export function solidsAtRatioPct(recipe: Recipe, ratioPct: number): number {
  const sugarOfSolids = recipe.sugarPct / standardSolidsPct(recipe);
  const ratio = pctToFrac(ratioPct);
  return fracToPct(ratio / (sugarOfSolids + ratio * (1 - sugarOfSolids)));
}

/** The total solids that keep the sugar ratio within its limits (H140). */
export const solidsWindowPct = (recipe: Recipe): { min: number; max: number } => ({
  min: solidsAtRatioPct(recipe, recipe.sugarRatioMinPct),
  max: solidsAtRatioPct(recipe, recipe.sugarRatioMaxPct),
});

/** Whether the condensed milk may go forward at these total solids. */
export function ratioInLimits(recipe: Recipe, solidsPct: number): boolean {
  const ratio = sugarRatioPct(recipe, solidsPct);
  return ratio >= recipe.sugarRatioMinPct && ratio <= recipe.sugarRatioMaxPct;
}

/** The condensed milk's density at its total solids (H143): water and solids keep their own volumes, the recipe's set to its density. */
export function densityKgPerL(recipe: Recipe, solidsPct: number): number {
  const standard = pctToFrac(standardSolidsPct(recipe));
  const solidsLPerKg = (1 / recipe.densityKgPerL - (1 - standard)) / standard;
  const solids = pctToFrac(solidsPct);
  return 1 / (1 - solids + solids * solidsLPerKg);
}

/** Lactose per 100 g of the condensed milk's water at its total solids (H141). */
export function lactoseGPer100G(recipe: Recipe, solidsPct: number): number {
  return (100 * lactosePct(recipe, solidsPct)) / (100 - solidsPct);
}

function lactosePct(recipe: Recipe, solidsPct: number): number {
  return (solidsPct * recipe.snfPct * recipe.lactoseOfSnfFrac) / standardSolidsPct(recipe);
}

/** The share of the lactose that comes out of solution once the milk is cold (H141). */
export function crystallizingFrac(recipe: Recipe, solidsPct: number, finalLactoseGPer100G: number): number {
  return Math.max(0, 1 - finalLactoseGPer100G / lactoseGPer100G(recipe, solidsPct));
}

/** Lactose crystallizes with a molecule of water: α-lactose monohydrate, 360.31 against 342.30 g/mol. */
const MONOHYDRATE = 360.31 / 342.3;

/** Lactose crystals as a share of the condensed milk once `doneFrac` of what can crystallize has (H141). */
export function crystalsPct(recipe: Recipe, solidsPct: number, finalLactoseGPer100G: number, doneFrac: number): number {
  return lactosePct(recipe, solidsPct) * crystallizingFrac(recipe, solidsPct, finalLactoseGPer100G) * doneFrac * MONOHYDRATE;
}

/**
 * The crystals' size (H141): every seed grain grows alike and no new ones form, so its volume grows as the crystals' mass
 * does: seed µm × ∛((seed + crystals) ÷ seed). A small dose has few grains to share the lactose, which grow large.
 */
export function crystalUm(seedUm: number, seedPct: number, crystalsPctNow: number): number {
  return seedUm * Math.cbrt((seedPct + crystalsPctNow) / seedPct);
}

/**
 * What is left, over a tank filled evenly over fillS, of something each litre comes in with and loses with time constant
 * tauS (H142): its lactose still dissolved, its warmth.
 */
export const leftAtFullFrac = (fillS: number, tauS: number): number => (tauS / fillS) * (1 - Math.exp(-fillS / tauS));

/** How far the lactose of a tank filled evenly over fillS has crystallized when it is full (H142). */
export const crystallizedAtFullFrac = (fillS: number, tauS: number): number => 1 - leftAtFullFrac(fillS, tauS);

/** Time until `readyFrac` of the lactose has crystallized, from `doneFrac` (H142). */
export function timeToReadyS(doneFrac: number, readyFrac: number, tauS: number): number {
  return Math.max(0, tauS * Math.log((1 - doneFrac) / (1 - readyFrac)));
}

/** Turns a minute of a rotary machine that puts a can through each of its stations a turn (H143). */
export const machineRpm = (cansPerH: number, stations: number): number => cansPerH / sToMin(hToS(1)) / stations;

/** A cylinder's bore area, mm². */
const boreAreaMm2 = (boreMm: number): number => (Math.PI * boreMm ** 2) / 4;

/** The stroke that pushes out a fill of fillG (H143): its volume ÷ the bore's area. Grams ÷ kg/L are millilitres. */
export const strokeMm = (fillG: number, density: number, boreMm: number): number => mlToMm3(fillG / density) / boreAreaMm2(boreMm);

type Seam = ScmConfig['seamer']['seam'];

/** The seam's thickness (H144): three layers of cover, two of body and the room between them. */
export const seamThicknessMm = (seam: Seam): number => 3 * seam.coverPlateMm + 2 * seam.bodyPlateMm + seam.freeSpaceMm;

/** How much of the seam's inside length the body and cover hooks overlap (H144). */
export function seamOverlapPct(seam: Seam, heightMm: number, bodyHookMm: number, coverHookMm: number): number {
  const overlapMm = bodyHookMm + coverHookMm + seam.coverPlateMm - heightMm;
  return fracToPct(overlapMm / (heightMm - (2 * seam.coverPlateMm + seam.bodyPlateMm)));
}

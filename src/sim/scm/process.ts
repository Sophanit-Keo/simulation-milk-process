// Stages 17–20 (phase 32, D35): the milk and the sugar, the evaporator, the flash cooler and its seed, and the
// crystallizing tanks. Each step:
//   1. The silo's tanker and the sugar silo's delivery unload, when either runs low.
//   2. The tanks: their lactose crystallizes and they cool; a rinsed one is empty again.
//   3. The evaporator: its outlet's total solids follow the set point. The end point is the check: while the sugar ratio
//      is outside its limits, after a clean or at a set point outside them, the milk goes round again and none goes
//      forward. With no tank free it stands by; after its run it cleans.
//   4. What goes forward is flash cooled, seeded and mixed into the tank that is filling.
// The filler draws from the tanks after this, in the same step (canning.ts).
import { fracToPct, hToS, pctToFrac, sToH, type PlantConfig, type ScmEvaporatorMode, type ScmSnapshot, type ScmTank, type ScmTankState } from '../../contracts';
import type { Setpoints } from '../core';
import { lagToward, surplusCreamFrac } from '../formulas';
import { boilerGasKw, boilerGasKwh, steamLph } from '../liquid/stageModels';
import type { LogTag, LogWriter } from '../log';
import {
  crystallizedAtFullFrac,
  crystalsPct,
  crystalUm,
  effectSolidsPct,
  evaporatorFlows,
  feedSolidsPct,
  lactoseGPer100G,
  leftAtFullFrac,
  ratioInLimits,
  recipeMix,
  sugarRatioPct,
  timeToReadyS,
  type ScmFlows,
} from './formulas';

/** Kilograms, litres and times this close count as nothing. */
const EPS = 1e-9;
/** What flows while nothing goes forward. */
const NO_FLOW: ScmFlows = { milkKgPerH: 0, syrupKgPerH: 0, sugarKgPerH: 0, scmKgPerH: 0, waterKgPerH: 0 };
/** What an emptied tank still holds counts as nothing under this. */
const EMPTY_KG = 1e-6;

/**
 * How the night left it at 06:00 (D38): the evaporator 8 h into its run; one tank feeding the filler, full 12 h ago and
 * 60% of it left; one full for 4.75 h, its lactose 90% crystallized; one three quarters full; one empty.
 */
const OPENING = { runS: hToS(8), feeding: { sinceFullS: hToS(12), leftFrac: 0.6 }, crystallizing: { sinceFullS: hToS(4.75) }, filling: { fullFrac: 0.75 } } as const;

/** Everything summed since the plant opened, for the mass balance and the acceptance run. */
export interface ScmProcessTotals {
  tankerInL: number;
  rawDrawnL: number;
  creamL: number;
  milkKg: number;
  sugarInKg: number;
  sugarKg: number;
  syrupKg: number;
  waterKg: number;
  scmKg: number;
  seedKg: number;
  toFillerKg: number;
  steamKg: number;
  /** Cleans of the evaporator begun, and the time it took to start after one, held its milk back or stood by for a tank. */
  cleans: number;
  startingS: number;
  recirculatingS: number;
  standbyS: number;
  /** Tanks whose lactose finished crystallizing. */
  tanksReady: number;
}

interface Tank {
  state: ScmTankState;
  kg: number;
  /** Dry matter and seed in it, so a tank filled at two set points has the mean of both. */
  dryKg: number;
  seedKg: number;
  tempC: number;
  /** How much of its lactose that can crystallize has, 0–1. */
  doneFrac: number;
  readyS: number | null;
  rinseLeftS: number;
}

/** What the filler draws: the condensed milk in the tank that feeds it. */
export interface ScmFeed {
  solidsPct: number;
  tempC: number;
  crystalUm: number;
}

export interface ScmProcess {
  /** Stages 17–20 for one step of dtS ending at timeS. */
  step(dtS: number, timeS: number, setpoints: Readonly<Setpoints>, log: LogWriter): void;
  /** Kilograms the filler can take without waiting: the tank it empties and those that are ready. */
  availableKg(): number;
  /** Takes kg for the filler, from the oldest ready tank on; the caller has checked availableKg. */
  draw(kg: number): void;
  /** The milk the filler draws, or drew last. */
  feed(): ScmFeed;
  view(setpoints: Readonly<Setpoints>, timeS: number): Pick<ScmSnapshot, 'milk' | 'sugar' | 'evaporator' | 'cooling' | 'tanks' | 'energy'>;
  totals(): Readonly<ScmProcessTotals>;
  /** What the mass balance needs: the silos, what is still in the tanker and the delivery, and the tanks. */
  inventory(): { siloL: number; tankerLeftL: number; sugarKg: number; deliveryLeftKg: number; tanksKg: number };
}

export function createScmProcess(config: PlantConfig, openS: number): ScmProcess {
  const { scm: plant } = config;
  const { recipe, silo, sugar, forewarm, evaporator, cooling, tanks: farm } = plant;
  const tag: LogTag = { topic: 'scm', line: 'scm' };
  const mix = recipeMix(recipe);
  const milkPerRaw = 1 - surplusCreamFrac(config.standardization.rawMilkFatPct, mix.milkFatPct, config.standardization.creamFatPct);
  const lastEffectC = evaporator.effectsC[evaporator.effectsC.length - 1];

  const totals: ScmProcessTotals = {
    tankerInL: 0,
    rawDrawnL: 0,
    creamL: 0,
    milkKg: 0,
    sugarInKg: 0,
    sugarKg: 0,
    syrupKg: 0,
    waterKg: 0,
    scmKg: 0,
    seedKg: 0,
    toFillerKg: 0,
    steamKg: 0,
    cleans: 0,
    startingS: 0,
    recirculatingS: 0,
    standbyS: 0,
    tanksReady: 0,
  };
  let siloL = silo.capacityL * silo.startFrac;
  let tankerLeftL = 0;
  let sugarKg = sugar.siloKg * sugar.startFrac;
  let deliveryLeftKg = 0;

  // The evaporator, in production at its set point.
  let mode: ScmEvaporatorMode = 'production';
  let solidsPct = evaporator.solidsPct;
  let runSinceCleanS: number = OPENING.runS;
  let cleanLeftS = 0;
  /** It has sent milk forward since its last clean. */
  let started = true;
  let flows = evaporatorFlows(recipe, evaporator.milkKgPerH, solidsPct);
  /** Steam while the effects boil: for the water they take off, and to top up the forewarming's recovered heat (H146). */
  const boilingKgPerH = (waterKgPerH: number): number =>
    waterKgPerH * evaporator.steamPerWaterFrac + steamLph(config, evaporator.milkKgPerH, forewarm.preheatC, forewarm.toEvaporatorC);
  let steamKgPerH = boilingKgPerH(flows.waterKgPerH);

  const emptyTank = (): Tank => ({ state: 'empty', kg: 0, dryKg: 0, seedKg: 0, tempC: farm.coldC, doneFrac: 0, readyS: null, rinseLeftS: 0 });
  /** A tank the night filled to `fullFrac` at the plant's rate, sinceFullS ago (H142), of which leftFrac is left. */
  const openingTank = (state: ScmTankState, fullFrac: number, sinceFullS: number, leftFrac = 1): Tank => {
    const fillS = hToS((farm.capacityKg * fullFrac) / flows.scmKgPerH);
    const left = (tauS: number): number => leftAtFullFrac(fillS, tauS) * Math.exp(-sinceFullS / tauS);
    const kg = farm.capacityKg * fullFrac * leftFrac;
    return {
      state,
      kg,
      dryKg: kg * pctToFrac(evaporator.solidsPct),
      seedKg: kg * pctToFrac(cooling.seedPct),
      tempC: farm.coldC + (cooling.seedC - farm.coldC) * left(farm.coolTauS),
      doneFrac: 1 - left(farm.crystalTauS),
      readyS: state === 'emptying' ? openS - sinceFullS + timeToReadyS(crystallizedAtFullFrac(fillS, farm.crystalTauS), farm.readyFrac, farm.crystalTauS) : null,
      rinseLeftS: 0,
    };
  };
  const tanks: Tank[] = Array.from({ length: farm.count }, (_, i) => {
    if (i === 0) return openingTank('emptying', 1, OPENING.feeding.sinceFullS, OPENING.feeding.leftFrac);
    if (i === 1) return openingTank('crystallizing', 1, OPENING.crystallizing.sinceFullS);
    if (i === 2) return openingTank('filling', OPENING.filling.fullFrac, 0);
    return emptyTank();
  });

  const tankSolidsPct = (tank: Tank): number => (tank.kg > 0 ? fracToPct(tank.dryKg / tank.kg) : 0);
  const tankSeedPct = (tank: Tank): number => fracToPct(tank.seedKg / tank.kg);
  /** The size of a tank's crystals once doneFrac of its lactose has crystallized. */
  const tankCrystalUm = (tank: Tank, doneFrac: number): number => {
    const seedPct = tankSeedPct(tank);
    return crystalUm(cooling.seedUm, seedPct, crystalsPct(recipe, tankSolidsPct(tank), cooling.finalLactoseGPer100G, doneFrac));
  };
  const feedOf = (tank: Tank): ScmFeed => ({ solidsPct: tankSolidsPct(tank), tempC: tank.tempC, crystalUm: tankCrystalUm(tank, tank.doneFrac) });
  /** The milk of the tank the filler emptied last: what its bowl holds until it starts on the next. */
  let lastFeed: ScmFeed = feedOf(tanks[0]);

  const isFilling = (tank: Tank): boolean => tank.state === 'filling' || tank.state === 'empty';
  const roomKg = (): number => tanks.reduce((sum, tank) => sum + (isFilling(tank) ? farm.capacityKg - tank.kg : 0), 0);

  /** Mixes kg of milk just seeded into the tank that is filling, and on into the next empty one. */
  function fillTanks(kg: number, milkSolidsPct: number, seedPct: number): void {
    let leftKg = kg;
    while (leftKg > EPS) {
      const tank = tanks.find((one) => one.state === 'filling') ?? tanks.find((one) => one.state === 'empty');
      if (!tank) return;
      tank.state = 'filling';
      const inKg = Math.min(leftKg, farm.capacityKg - tank.kg);
      const share = inKg / (tank.kg + inKg);
      // The new milk comes in warm, its lactose still dissolved.
      tank.tempC += (cooling.seedC - tank.tempC) * share;
      tank.doneFrac *= 1 - share;
      tank.kg += inKg;
      tank.dryKg += inKg * pctToFrac(milkSolidsPct);
      tank.seedKg += inKg * pctToFrac(seedPct);
      leftKg -= inKg;
      if (tank.kg >= farm.capacityKg - EMPTY_KG) tank.state = 'crystallizing';
    }
  }

  function stepTanks(dtS: number, timeS: number, log: LogWriter): void {
    for (const [i, tank] of tanks.entries()) {
      if (tank.state === 'cleaning') {
        tank.rinseLeftS -= dtS;
        if (tank.rinseLeftS <= EPS) Object.assign(tank, emptyTank());
        continue;
      }
      if (tank.state === 'empty') continue;
      tank.tempC = lagToward(tank.tempC, farm.coldC, dtS, farm.coolTauS);
      tank.doneFrac = lagToward(tank.doneFrac, 1, dtS, farm.crystalTauS);
      if (tank.state === 'crystallizing' && tank.doneFrac >= farm.readyFrac - EPS) {
        tank.state = 'ready';
        tank.readyS = timeS;
        totals.tanksReady += 1;
        const um = tankCrystalUm(tank, 1);
        if (um > cooling.smoothMaxUm) {
          log(timeS, 'warn', `Crystallizing tank ${i + 1}: lactose crystals of ${um.toFixed(1)} µm, over the ${cooling.smoothMaxUm} µm the tongue feels`, tag);
        }
      }
    }
  }

  /** The silo and the sugar silo take in what their tankers unload; one is called when the silo runs low. */
  function stepDeliveries(dtS: number): void {
    if (tankerLeftL <= EPS && siloL < silo.tankerBelowFrac * silo.capacityL) tankerLeftL = silo.tankerL;
    const inL = Math.min(tankerLeftL, silo.tankerUnloadLph * sToH(dtS), silo.capacityL - siloL);
    siloL += inL;
    tankerLeftL -= inL;
    totals.tankerInL += inL;
    if (deliveryLeftKg <= EPS && sugarKg < sugar.deliveryBelowFrac * sugar.siloKg) deliveryLeftKg = sugar.deliveryKg;
    const inKg = Math.min(deliveryLeftKg, sugar.deliveryKgPerH * sToH(dtS), sugar.siloKg - sugarKg);
    sugarKg += inKg;
    deliveryLeftKg -= inKg;
    totals.sugarInKg += inKg;
  }

  function stepEvaporator(dtS: number, timeS: number, setpoints: Readonly<Setpoints>, log: LogWriter): void {
    flows = NO_FLOW;
    steamKgPerH = 0;
    if (mode === 'cleaning') {
      cleanLeftS -= dtS;
      if (cleanLeftS > EPS) return;
      // It starts again on fresh milk and syrup, which go round until they are thick enough.
      mode = 'starting';
      started = false;
      cleanLeftS = 0;
      runSinceCleanS = 0;
      solidsPct = feedSolidsPct(recipe);
      return;
    }
    if (runSinceCleanS >= evaporator.runS - EPS) {
      mode = 'cleaning';
      cleanLeftS = evaporator.cleanS;
      totals.cleans += 1;
      log(timeS, 'info', `Evaporator cleaning after ${sToH(evaporator.runS).toFixed(0)} h of production`, tag);
      return;
    }
    solidsPct = lagToward(solidsPct, setpoints.scmSolidsPct, dtS, evaporator.lagS);
    const full = evaporatorFlows(recipe, evaporator.milkKgPerH, solidsPct);
    const was = mode;
    if (!ratioInLimits(recipe, solidsPct)) {
      // Between two set points within the limits the solids never leave them: outside, it is starting or the set point is.
      const setPct = setpoints.scmSolidsPct;
      mode = started || !ratioInLimits(recipe, setPct) ? 'recirculating' : 'starting';
      steamKgPerH = boilingKgPerH(full.waterKgPerH);
      totals[mode === 'starting' ? 'startingS' : 'recirculatingS'] += dtS;
      if (mode === 'recirculating' && was !== 'recirculating') {
        const ratio = sugarRatioPct(recipe, setPct);
        const why = ratio < recipe.sugarRatioMinPct ? `under ${recipe.sugarRatioMinPct}%, where yeasts can grow` : `over ${recipe.sugarRatioMaxPct}%, where the sugar would crystallize`;
        log(timeS, 'bad', `Evaporator holds its milk back: ${setPct.toFixed(1)}% total solids leaves ${ratio.toFixed(1)}% sugar in the water, ${why}`, tag);
      }
    } else if (roomKg() <= EPS) {
      mode = 'standby';
      totals.standbyS += dtS;
      if (was !== 'standby') log(timeS, 'info', 'Evaporator standing by: every crystallizing tank is in use', tag);
      return;
    } else {
      mode = 'production';
      if (was === 'recirculating' || was === 'starting') log(timeS, 'ok', `Evaporator sends condensed milk forward again, at ${solidsPct.toFixed(1)}% total solids`, tag);
      started = true;
      // Held back if the milk, the sugar or the tanks' room will not last the step.
      const wantKg = full.scmKgPerH * sToH(dtS);
      const rawL = (full.milkKgPerH / milkPerRaw) * sToH(dtS);
      const frac = Math.min(1, siloL / rawL, sugarKg / (full.sugarKgPerH * sToH(dtS)), roomKg() / wantKg);
      flows = frac === 1 ? full : evaporatorFlows(recipe, evaporator.milkKgPerH * frac, solidsPct);
      steamKgPerH = boilingKgPerH(full.waterKgPerH) * frac;
      const h = sToH(dtS);
      siloL = Math.max(0, siloL - rawL * frac);
      sugarKg = Math.max(0, sugarKg - flows.sugarKgPerH * h);
      totals.rawDrawnL += rawL * frac;
      totals.creamL += rawL * frac * (1 - milkPerRaw);
      totals.milkKg += flows.milkKgPerH * h;
      totals.sugarKg += flows.sugarKgPerH * h;
      totals.syrupKg += flows.syrupKgPerH * h;
      totals.waterKg += flows.waterKgPerH * h;
      totals.scmKg += flows.scmKgPerH * h;
      totals.seedKg += flows.scmKgPerH * h * pctToFrac(setpoints.scmSeedPct);
      runSinceCleanS += dtS;
      fillTanks(flows.scmKgPerH * h, solidsPct, setpoints.scmSeedPct);
    }
    totals.steamKg += steamKgPerH * sToH(dtS);
  }

  /** The tank the filler empties: the one it is on, or the one that has been ready longest. */
  function feeder(): Tank | null {
    const on = tanks.find((tank) => tank.state === 'emptying');
    if (on) return on;
    let oldest: Tank | null = null;
    for (const tank of tanks) if (tank.state === 'ready' && (oldest === null || (tank.readyS ?? 0) < (oldest.readyS ?? 0))) oldest = tank;
    return oldest;
  }

  const tankView = (tank: Tank, timeS: number): ScmTank => {
    const holds = tank.kg > 0;
    return {
      state: tank.state,
      levelKg: tank.kg,
      capacityKg: farm.capacityKg,
      tempC: tank.tempC,
      solidsPct: tankSolidsPct(tank),
      crystallizedPct: holds ? fracToPct(tank.doneFrac) : 0,
      crystalUm: holds ? tankCrystalUm(tank, tank.doneFrac) : 0,
      readyAtS: tank.state === 'crystallizing' ? timeS + timeToReadyS(tank.doneFrac, farm.readyFrac, farm.crystalTauS) : holds ? tank.readyS : null,
    };
  };

  return {
    step(dtS, timeS, setpoints, log) {
      stepDeliveries(dtS);
      stepTanks(dtS, timeS, log);
      stepEvaporator(dtS, timeS, setpoints, log);
    },
    availableKg: () => tanks.reduce((sum, tank) => sum + (tank.state === 'emptying' || tank.state === 'ready' ? tank.kg : 0), 0),
    draw(kg) {
      let leftKg = kg;
      totals.toFillerKg += kg;
      while (leftKg > EPS) {
        const tank = feeder();
        if (!tank) return;
        tank.state = 'emptying';
        const outKg = Math.min(leftKg, tank.kg);
        leftKg -= outKg;
        if (tank.kg - outKg <= EMPTY_KG) {
          lastFeed = feedOf(tank);
          Object.assign(tank, emptyTank(), { state: 'cleaning', rinseLeftS: farm.rinseS });
          continue;
        }
        const keep = 1 - outKg / tank.kg;
        tank.kg -= outKg;
        tank.dryKg *= keep;
        tank.seedKg *= keep;
      }
    },
    feed() {
      const on = tanks.find((tank) => tank.state === 'emptying');
      return on ? feedOf(on) : lastFeed;
    },
    view(setpoints, timeS) {
      const boiling = mode !== 'standby' && mode !== 'cleaning';
      // Cleaning, it holds no milk to read; the cooler's end values are those of its set points.
      const holdsMilk = mode !== 'cleaning';
      const endPct = setpoints.scmSolidsPct;
      const endUm = crystalUm(cooling.seedUm, setpoints.scmSeedPct, crystalsPct(recipe, endPct, cooling.finalLactoseGPer100G, 1));
      const effectsPct = effectSolidsPct(recipe, Math.max(solidsPct, feedSolidsPct(recipe)), evaporator.effectsC.length, evaporator.syrupEffect);
      return {
        milk: {
          rawLph: flows.milkKgPerH / milkPerRaw,
          milkKgPerH: flows.milkKgPerH,
          fatPct: mix.milkFatPct,
          snfPct: recipe.milkSnfPct,
          silo: { levelL: siloL, capacityL: silo.capacityL },
        },
        sugar: {
          sugarKgPerH: flows.sugarKgPerH,
          syrupKgPerH: flows.syrupKgPerH,
          syrupPct: recipe.syrupPct,
          syrupC: sugar.syrupC,
          silo: { levelKg: sugarKg, capacityKg: sugar.siloKg },
        },
        evaporator: {
          mode,
          modeRemainingS: mode === 'cleaning' ? Math.max(0, cleanLeftS) : 0,
          forewarmC: forewarm.tempC,
          forewarmHoldS: forewarm.holdS,
          milkKgPerH: flows.milkKgPerH,
          syrupKgPerH: flows.syrupKgPerH,
          waterKgPerH: flows.waterKgPerH,
          scmKgPerH: flows.scmKgPerH,
          solidsPct: holdsMilk ? solidsPct : 0,
          sugarRatioPct: holdsMilk ? sugarRatioPct(recipe, solidsPct) : 0,
          inLimits: holdsMilk && ratioInLimits(recipe, solidsPct),
          effects: evaporator.effectsC.map((boilC, i) => ({ boilC, solidsPct: boiling ? effectsPct[i] : 0 })),
          runSinceCleanS,
          runLimitS: evaporator.runS,
        },
        cooling: {
          flowKgPerH: flows.scmKgPerH,
          inletC: lastEffectC,
          outletC: cooling.seedC,
          lactoseGPer100G: lactoseGPer100G(recipe, endPct),
          finalLactoseGPer100G: cooling.finalLactoseGPer100G,
          seedPct: setpoints.scmSeedPct,
          seedKgPerH: flows.scmKgPerH * pctToFrac(setpoints.scmSeedPct),
          crystalUm: endUm,
          smoothMaxUm: cooling.smoothMaxUm,
        },
        tanks: tanks.map((tank) => tankView(tank, timeS)),
        energy: {
          steamKgPerH,
          gasKw: boilerGasKw(config, steamKgPerH),
          steamKg: totals.steamKg,
          gasKwh: boilerGasKwh(config, totals.steamKg),
        },
      };
    },
    totals: () => ({ ...totals }),
    inventory: () => ({ siloL, tankerLeftL, sugarKg, deliveryLeftKg, tanksKg: tanks.reduce((sum, tank) => sum + tank.kg, 0) }),
  };
}

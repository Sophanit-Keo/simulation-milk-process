// What stages 17–22 show, read off one ScmSnapshot (contracts v13): the values the info panel's rows name
// (src/data/stages.json), the lamps, and the line's measuring points, as src/sim/yogurt/view.ts does for the yogurt line.
import { fracToPct, gToKg, type LinePoint, type PlantConfig, type ScmLinePointId, type ScmSnapshot, type ScmStageId, type Status } from '../../contracts';
import type { Setpoints } from '../core';

export type ScmStageValues = Record<ScmStageId, Record<string, number>>;

export interface ScmView {
  scm: ScmSnapshot;
  values: ScmStageValues;
  statuses: Record<ScmStageId, Status>;
  line: Record<ScmLinePointId, LinePoint>;
}

/** The tank that feeds the filler: the one being emptied, or the one that has been ready longest. */
export function feedingTank(scm: ScmSnapshot): ScmSnapshot['tanks'][number] | null {
  const emptying = scm.tanks.find((tank) => tank.state === 'emptying');
  if (emptying) return emptying;
  const ready = scm.tanks.filter((tank) => tank.state === 'ready');
  return ready.sort((a, b) => (a.readyAtS ?? 0) - (b.readyAtS ?? 0))[0] ?? null;
}

const rejected = ({ rejects }: ScmSnapshot['canning']): number => rejects.underFill + rejects.overFill + rejects.seamHold;
/** The lowest reading of the last teardown's seams, the one that counts. */
const lowest = (scm: ScmSnapshot, key: 'overlapPct' | 'tightnessPct'): number => scm.canning.seamer.seams.reduce((low, seam) => Math.min(low, seam[key]), Number.POSITIVE_INFINITY);

/** The values of stages 17–22, from the snapshot and the live set points. */
export function scmStageValues(config: PlantConfig, setpoints: Readonly<Setpoints>, scm: ScmSnapshot): ScmStageValues {
  const { milk, sugar, evaporator, cooling, tanks, canning, store, kpis, energy } = scm;
  const { scm: plant } = config;
  return {
    17: {
      milkKgPerH: milk.milkKgPerH,
      milkFatPct: milk.fatPct,
      siloTempC: plant.silo.tempC,
      siloLevelPct: fracToPct(milk.silo.levelL / milk.silo.capacityL),
      sugarKgPerH: sugar.sugarKgPerH,
      syrupPct: sugar.syrupPct,
      sugarLevelPct: fracToPct(sugar.silo.levelKg / sugar.silo.capacityKg),
    },
    18: {
      forewarmC: evaporator.forewarmC,
      forewarmHoldS: evaporator.forewarmHoldS,
      waterKgPerH: evaporator.waterKgPerH,
      scmKgPerH: evaporator.scmKgPerH,
      solidsPct: evaporator.solidsPct,
      setpointPct: setpoints.scmSolidsPct,
      sugarRatioPct: evaporator.sugarRatioPct,
      steamKgPerH: energy.steamKgPerH,
    },
    19: {
      inletC: cooling.inletC,
      outletC: cooling.outletC,
      lactoseGPer100G: cooling.lactoseGPer100G,
      seedPct: cooling.seedPct,
      seedKgPerH: cooling.seedKgPerH,
      crystalUm: cooling.crystalUm,
    },
    20: {
      crystallizingCount: tanks.filter((tank) => tank.state === 'crystallizing').length,
      readyCount: tanks.filter((tank) => tank.state === 'ready').length,
      storedKg: tanks.reduce((sum, tank) => sum + tank.levelKg, 0),
      coldC: plant.tanks.coldC,
      crystalUm: kpis.crystalUm,
    },
    21: {
      cansPerH: canning.cansPerH,
      setRateCansPerH: setpoints.scmRateCansPerH,
      cansMade: canning.cansMade,
      cansRejected: rejected(canning),
      fillTargetG: plant.filler.fill.targetG,
      overlapPct: lowest(scm, 'overlapPct'),
      tightnessPct: lowest(scm, 'tightnessPct'),
    },
    22: {
      palletsHeld: store.palletsHeld,
      palletsReleased: store.palletsReleased,
      tempC: store.tempC,
      holdDays: plant.store.holdDays,
      trucksShipped: store.trucksShipped,
      cansPerPallet: plant.store.cansPerTray * plant.store.traysPerPallet,
    },
  };
}

/**
 * The lamps of stages 17–22: grey while a stage stands, green while it runs, amber for a clean, a start, a wait or
 * crystals the tongue would feel, red for milk held back for its sugar ratio or a canning line that has stopped.
 */
export function scmStatuses(config: PlantConfig, scm: ScmSnapshot): Record<ScmStageId, Status> {
  const { milk, evaporator, cooling, tanks, canning, store, kpis } = scm;
  const sandy = (um: number): boolean => um > cooling.smoothMaxUm;
  const holding = tanks.some((tank) => tank.levelKg > 0);
  return {
    17: milk.milkKgPerH > 0 ? 'ok' : 'idle',
    18: ({ production: 'ok', starting: 'warn', recirculating: 'bad', standby: 'idle', cleaning: 'warn' } as const)[evaporator.mode],
    19: cooling.flowKgPerH === 0 ? 'idle' : sandy(cooling.crystalUm) ? 'warn' : 'ok',
    20: !holding ? 'idle' : tanks.some((tank) => sandy(tank.crystalUm)) ? 'warn' : 'ok',
    21: canning.state === 'running' && sandy(kpis.crystalUm) ? 'warn' : ({ running: 'ok', starved: 'warn', stopped: 'bad', cleaning: 'warn' } as const)[canning.state],
    22: store.palletsHeld + store.palletsReleased > config.scm.store.positions ? 'warn' : store.batches.length > 0 ? 'ok' : 'idle',
  };
}

/**
 * The line's measuring points in flow order. Its pipes show litres an hour, so its masses are divided by the condensed
 * milk's density, which is near the hot syrup's too.
 */
export function scmLinePoints(config: PlantConfig, scm: ScmSnapshot): Record<ScmLinePointId, LinePoint> {
  const { milk, sugar, evaporator, cooling, canning } = scm;
  const { scm: plant } = config;
  const point = (tempC: number, flowLph: number): LinePoint => ({ tempC, flowLph });
  const scmLph = evaporator.scmKgPerH / plant.recipe.densityKgPerL;
  const feeding = feedingTank(scm);
  const feedC = feeding?.tempC ?? plant.tanks.coldC;
  const cansLph = (canning.cansPerH * gToKg(plant.filler.fill.targetG)) / canning.filler.densityKgPerL;
  return {
    sSilo: point(plant.silo.tempC, milk.rawLph),
    sMilkTank: point(plant.silo.tempC, milk.milkKgPerH),
    sForewarmer: point(plant.forewarm.toEvaporatorC, milk.milkKgPerH),
    sSyrup: point(sugar.syrupC, sugar.syrupKgPerH / plant.recipe.densityKgPerL),
    sEvaporator: point(cooling.inletC, scmLph),
    sFlashCooler: point(cooling.outletC, scmLph),
    sTank: point(feedC, cansLph),
    sFiller: point(feedC, cansLph),
  };
}

/** Values, lamps and points together. */
export function scmView(config: PlantConfig, setpoints: Readonly<Setpoints>, scm: ScmSnapshot): ScmView {
  return {
    scm,
    values: scmStageValues(config, setpoints, scm),
    statuses: scmStatuses(config, scm),
    line: scmLinePoints(config, scm),
  };
}

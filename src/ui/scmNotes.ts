// The live readings on top of the condensed milk line's machine notes (src/data/machineNotes.json, phase 32), as
// machineNotes.ts has for the yogurt line's and shows for both: the evaporator, the lactose seed, the crystallizing tanks,
// the Elmar filler, the Angelus seamer, the can line's checks and the can store.
import { fracToPct, type PlantConfig, type ScmCanningSnapshot, type ScmSnapshot, type ScmTankState, type Snapshot } from '../contracts';
import plantJson from '../data/plant.json';
import { msg, t, tr } from '../i18n';
import { formatDuration, formatNumber, formatSimTime, NO_VALUE, withUnit } from './format';
import type { StateText } from './liquidRows';
import type { NoteFact } from './machineNotes';
import {
  count,
  crystalText,
  degC,
  FILL_LIMITS,
  kgPerH,
  leastOf,
  pct,
  perMinute,
  RATIO_LIMITS,
  scmCanningText,
  scmEvaporatorText,
  scmReleaseText,
  scmSmoothText,
  scmTankPct,
  scmTruckText,
} from './scmRows';

const SCM: PlantConfig['scm'] = plantJson.scm;
const { fill } = SCM.filler;
const { seam } = SCM.seamer;

type FactReader = (scm: ScmSnapshot, snapshot: Snapshot) => NoteFact;

const fact = ({ text, status }: StateText): NoteFact => ({ text, state: status });
const NONE: NoteFact = { text: NO_VALUE, state: 'idle' };
const grams = (value: number, decimals = 0): string => withUnit(formatNumber(value, decimals), 'g');
/** A reading that only counts while the canning line runs. */
const running = (canning: ScmCanningSnapshot, text: string): NoteFact => (canning.state === 'running' ? { text, state: 'ok' } : { text: tr('Standing'), state: 'idle' });

const canningNow: FactReader = ({ canning }) => fact(scmCanningText(canning));
/** The last can's weight against the checkweigher's limits. */
const lastCan: FactReader = ({ canning }) => {
  const { lastFillG } = canning.filler;
  if (lastFillG === null) return NONE;
  return { text: t`${grams(lastFillG, 1)}, the target ${grams(fill.targetG)}`, state: lastFillG < fill.underBelowG || lastFillG > fill.overAboveG ? 'bad' : 'ok' };
};
/** Cans a check has thrown out so far: fine at none, a warning once there are some. */
const thrownOut = (cans: (canning: ScmCanningSnapshot) => number): FactReader => ({ canning }) => {
  const n = cans(canning);
  return { text: count(n, msg('can')), state: n > 0 ? 'warn' : 'ok' };
};
/** The lowest reading of the last teardown, against the least it may be. */
const lowest = (key: 'overlapPct' | 'tightnessPct', minPct: number): FactReader => ({ canning }) => {
  const { seams } = canning.seamer;
  if (seams.length === 0) return NONE;
  const least = leastOf(seams, key);
  return { text: t`${pct(least)}, must be ${pct(minPct)} or more`, state: least < minPct ? 'bad' : 'ok' };
};
const inTime = (atS: number | null, timeS: number): NoteFact => (atS === null ? { text: tr('Only while it runs'), state: 'idle' } : { text: t`in ${formatDuration(Math.max(0, atS - timeS))}`, state: 'ok' });
/** The tanks in one state, by number, with a reading each: "Tank 2, 90 %". */
const tanksIn = (state: ScmTankState, reading: (tank: ScmSnapshot['tanks'][number]) => string): FactReader => ({ tanks }) => {
  const found = tanks.flatMap((tank, i) => (tank.state === state ? [t`Tank ${i + 1}${reading(tank)}`] : []));
  return found.length > 0 ? { text: found.join(' · '), state: 'ok' } : { text: tr('None'), state: 'idle' };
};

/** Each note's live readings, by label, in the order shown. */
export const SCM_NOTE_FACTS: Readonly<Record<string, Readonly<Record<string, FactReader>>>> = {
  scmEvaporator: {
    Now: (scm) => fact(scmEvaporatorText(scm)),
    'Total solids': ({ evaporator }, snapshot) =>
      evaporator.solidsPct > 0 ? { text: t`${pct(evaporator.solidsPct, 1)}, set to ${pct(snapshot.stages[18].values.setpointPct ?? SCM.evaporator.solidsPct, 1)}`, state: 'ok' } : NONE,
    'Sugar in its water': ({ evaporator: e }) =>
      e.sugarRatioPct > 0 ? { text: t`${pct(e.sugarRatioPct, 1)}, goes forward at ${RATIO_LIMITS}`, state: e.inLimits ? 'ok' : e.mode === 'starting' ? 'warn' : 'bad' } : NONE,
    'Water boiled off': ({ evaporator }) => (evaporator.waterKgPerH > 0 ? { text: kgPerH(evaporator.waterKgPerH), state: 'ok' } : { text: tr('None goes forward'), state: 'idle' }),
    'Steam, with the forewarming': ({ energy }) => (energy.steamKgPerH > 0 ? { text: kgPerH(energy.steamKgPerH), state: 'ok' } : { text: tr('Shut'), state: 'idle' }),
  },
  scmSeeding: {
    'Out of the cooler': ({ cooling }) => (cooling.flowKgPerH > 0 ? { text: t`${degC(cooling.outletC)}, from ${degC(cooling.inletC)}`, state: 'ok' } : { text: tr('Nothing comes forward'), state: 'idle' }),
    'Lactose dosed': ({ cooling }) => (cooling.seedKgPerH > 0 ? { text: t`${kgPerH(cooling.seedKgPerH, 1)}, ${pct(cooling.seedPct, 2)} of the flow`, state: 'ok' } : { text: t`None now, set to ${pct(cooling.seedPct, 2)}`, state: 'idle' }),
    'In 100 g of its water': ({ cooling }) => ({ text: t`${grams(cooling.lactoseGPer100G, 1)} of lactose; ${grams(cooling.finalLactoseGPer100G)} stay dissolved`, state: 'ok' }),
    'Crystals this seed gives': (scm) => fact(scmSmoothText(scm)),
  },
  scmCrystallizers: {
    'Filling up': tanksIn('filling', (tank) => t`, ${scmTankPct(tank)} full`),
    Crystallizing: tanksIn('crystallizing', (tank) => t`, ${pct(tank.crystallizedPct)} done`),
    Ready: tanksIn('ready', () => ''),
    'Feeding the filler': tanksIn('emptying', (tank) => t`, ${scmTankPct(tank)} left`),
    'Crystals in the cans': ({ kpis, cooling }) => fact(crystalText(kpis.crystalUm, cooling.smoothMaxUm)),
  },
  elmarFiller: {
    Now: canningNow,
    Speed: ({ canning }) => running(canning, `${withUnit(formatNumber(canning.filler.rpm, 1), 'rpm')} · ${withUnit(formatNumber(canning.cansPerH), 'cans/h')}`),
    'Piston stroke': ({ canning }) => ({ text: t`${withUnit(formatNumber(canning.filler.strokeMm, 1), 'mm')}, at most ${withUnit(formatNumber(SCM.filler.maxStrokeMm, 1), 'mm')}`, state: canning.filler.strokeMm > SCM.filler.maxStrokeMm ? 'bad' : 'ok' }),
    'Milk in the bowl': ({ canning }) => ({ text: withUnit(formatNumber(canning.filler.densityKgPerL, 3), 'kg/L'), state: 'ok' }),
    'Last can': lastCan,
    'Mean of the batch': ({ canning }) => {
      const { meanFillG } = canning.filler;
      return meanFillG === null ? NONE : { text: t`${grams(meanFillG, 1)}, declared ${grams(SCM.filler.nominalG)}`, state: meanFillG < SCM.filler.nominalG ? 'bad' : 'ok' };
    },
  },
  angelusSeamer: {
    Now: canningNow,
    Speed: ({ canning }) => running(canning, t`${withUnit(formatNumber(canning.seamer.rpm, 1), 'rpm')} · ${formatNumber(canning.seamer.heads)} heads`),
    'Last teardown': ({ canning }) =>
      canning.seamer.seams.length === 0 ? NONE : { text: `${canning.seamer.ok ? tr('Passed') : tr('Failed')} ${formatSimTime(canning.seamer.lastTeardownS)}`, state: canning.seamer.ok ? 'ok' : 'bad' },
    'Lowest overlap': lowest('overlapPct', seam.minOverlapPct),
    'Lowest tightness': lowest('tightnessPct', seam.minTightnessPct),
    Lids: ({ canning }) => ({ text: t`${pct(canning.supply.lidsPct)} of the supply`, state: canning.stopReason === 'lids' ? 'bad' : canning.supply.lidsPct <= fracToPct(SCM.supply.refillBelowFrac) ? 'warn' : 'ok' }),
  },
  canSterilizer: {
    Now: ({ canning }) => running(canning, t`Steam on · ${count(perMinute(canning.cansPerH), msg('can'))} a minute`),
    'Empty cans': ({ canning }) => ({ text: t`${pct(canning.supply.cansPct)} of the supply`, state: canning.stopReason === 'cans' ? 'bad' : canning.supply.cansPct <= fracToPct(SCM.supply.refillBelowFrac) ? 'warn' : 'ok' }),
  },
  canCheckweigher: {
    'Last can': lastCan,
    Passes: () => ({ text: FILL_LIMITS, state: 'ok' }),
    'Too light': thrownOut((canning) => canning.rejects.underFill),
    'Too heavy': thrownOut((canning) => canning.rejects.overFill),
  },
  seamBench: {
    'Next look': ({ canning }, { timeS }) => inTime(canning.seamer.nextVisualS, timeS),
    'Next teardown': ({ canning }, { timeS }) => inTime(canning.seamer.nextTeardownS, timeS),
    'Teardowns so far': ({ canning }) => {
      const { passed, failed } = canning.seamer.teardowns;
      return { text: t`${formatNumber(passed)} passed · ${formatNumber(failed)} failed`, state: failed > 0 ? 'bad' : 'ok' };
    },
    'Cans cut open': ({ canning }) => ({ text: count(canning.cansTaken, msg('can')), state: 'ok' }),
    'Cans held back': thrownOut((canning) => canning.rejects.seamHold),
  },
  canStore: {
    'On hold': ({ store }) => ({ text: count(store.palletsHeld, msg('pallet')), state: store.palletsHeld > 0 ? 'ok' : 'idle' }),
    'Next release': (scm, { timeS }) => fact(scmReleaseText(scm, timeS)),
    Released: ({ store }) => ({ text: t`${count(store.palletsReleased, msg('pallet'))}, a truck takes ${formatNumber(SCM.store.palletsPerTruck)}`, state: store.palletsReleased > 0 ? 'ok' : 'idle' }),
    'At the dock': (scm, { timeS }) => fact(scmTruckText(scm, timeS)),
  },
};

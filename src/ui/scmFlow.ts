// The condensed milk line's process flow, step by step (phase 32): each stage 17–22's equipment in flow order
// (src/data/scmFlow.json), with the live reading at each step and the step's state (flowParts.ts), as processFlow.ts has
// for the yogurt line and draws for both.
import { fracToPct, SCM_STAGE_IDS, type PlantConfig, type ScmCanningSnapshot, type ScmSnapshot, type ScmStageId, type ScmTank, type Snapshot } from '../contracts';
import plantJson from '../data/plant.json';
import flowJson from '../data/scmFlow.json';
import { msg, t, tr } from '../i18n';
import { flowRate, fromStatus, parseFlow, type FlowState, type FlowStepInfo, type FlowStepView, type FlowView, type Reading } from './flowParts';
import { formatDuration, formatNumber, NO_VALUE, withUnit } from './format';
import {
  count,
  degC,
  FILL_LIMITS,
  kgPerH,
  leastOf,
  pct,
  perMinute,
  RATIO_LIMITS,
  SCM_STOP_TEXT,
  scmOf,
  scmPlacesText,
  scmReleaseText,
  scmTankPct,
  scmTankText,
  scmTruckText,
  um,
} from './scmRows';

const SCM: PlantConfig['scm'] = plantJson.scm;
/** The palletizer's layers a pallet (scene/equipment/scm/layout.ts): 8 trays a layer, 12 layers. */
const PALLET_LAYERS = 12;

/** Checks src/data/scmFlow.json: each of the line's stages once, its steps with ids unique in it, a name and a sentence. */
export const parseScmFlow = (json: unknown): ReadonlyMap<ScmStageId, readonly FlowStepInfo[]> => parseFlow(json, 'scmFlow.json', SCM_STAGE_IDS, 'condensed milk');

export const SCM_FLOW: ReadonlyMap<ScmStageId, readonly FlowStepInfo[]> = parseScmFlow(flowJson);

type Readers = Readonly<Record<string, (scm: ScmSnapshot, snapshot: Snapshot) => Reading>>;

const siloPct = (level: number, capacity: number): string => t`${pct(fracToPct(capacity > 0 ? level / capacity : 0))} full`;

/** A step the milk passes on its way to the evaporator: moving while the evaporator takes it. */
const milkStep = ({ milk }: ScmSnapshot, running: string): Reading => (milk.milkKgPerH > 0 ? { text: running, state: 'flow' } : { text: tr('No milk drawn'), state: 'idle' });

/** A step of the evaporator: moving in production, amber while it starts, red while its milk is held back. */
function evaporatorStep({ evaporator }: ScmSnapshot, running: string): Reading {
  switch (evaporator.mode) {
    case 'production':
      return { text: running, state: 'flow' };
    case 'starting':
      return { text: t`${running} · its milk goes round`, state: 'warn' };
    case 'recirculating':
      return { text: t`${running} · its milk goes round`, state: 'bad' };
    case 'cleaning':
      return { text: tr('Cleaning'), state: 'warn' };
    default:
      return { text: tr('Standing by'), state: 'idle' };
  }
}

function effectStep(scm: ScmSnapshot, index: number, extra = ''): Reading {
  const effect = scm.evaporator.effects[index];
  if (!effect) return { text: NO_VALUE, state: 'idle' };
  return evaporatorStep(scm, t`${degC(effect.boilC)} · leaves at ${pct(effect.solidsPct, 1)} solids${extra}`);
}

/** A crystallizing tank: moving while it fills or feeds the filler, holding while its lactose settles. */
function tankStep(tank: ScmTank | undefined, timeS: number): Reading {
  const { text, status } = scmTankText(tank, timeS);
  const moving = tank?.state === 'filling' || tank?.state === 'emptying';
  return { text, state: fromStatus(status, moving ? 'flow' : 'hold') };
}

/** The canning line's machines share one state: moving while it runs, red while it stands for an interlock. */
const CANNING_STATE: Readonly<Record<ScmCanningSnapshot['state'], FlowState>> = { running: 'flow', starved: 'warn', cleaning: 'warn', stopped: 'bad' };

/** A machine's reading while the canning line runs, or what the line does instead. */
function station({ canning }: ScmSnapshot, running: string): Reading {
  const state = CANNING_STATE[canning.state] ?? 'idle';
  if (state === 'flow') return { text: running, state };
  if (canning.state === 'cleaning') return { text: tr('Daily clean'), state };
  if (canning.state === 'starved') return { text: tr('Waiting for a ready tank'), state };
  return { text: canning.stopReason ? t`Stopped: ${tr(SCM_STOP_TEXT[canning.stopReason])}` : tr('Stopped'), state };
}

const READERS: Readonly<Record<ScmStageId, Readers>> = {
  17: {
    silo: ({ milk }) => ({ text: `${siloPct(milk.silo.levelL, milk.silo.capacityL)} · ${degC(SCM.silo.tempC)}`, state: milk.rawLph > 0 ? 'flow' : milk.silo.levelL > 0 ? 'hold' : 'idle' }),
    // A litre of milk counts as a kilogram (D13).
    separator: (scm) => milkStep(scm, t`${pct(scm.milk.fatPct, 2)} fat · ${withUnit(formatNumber(scm.milk.rawLph - scm.milk.milkKgPerH), 'L/h')} of cream`),
    milkTank: (scm) => milkStep(scm, t`${kgPerH(scm.milk.milkKgPerH)} to the forewarmer`),
    sugarSilo: ({ sugar }) => ({
      text: t`${siloPct(sugar.silo.levelKg, sugar.silo.capacityKg)} · ${kgPerH(sugar.sugarKgPerH)} drawn`,
      state: sugar.sugarKgPerH > 0 ? 'flow' : sugar.silo.levelKg > 0 ? 'hold' : 'idle',
    }),
    syrupTank: ({ sugar }) => (sugar.syrupKgPerH > 0 ? { text: t`${kgPerH(sugar.syrupKgPerH)} of syrup to the evaporator`, state: 'flow' } : { text: t`Kept at ${degC(sugar.syrupC)}, none drawn`, state: 'hold' }),
  },
  18: {
    forewarmer: (scm) => evaporatorStep(scm, t`${degC(scm.evaporator.forewarmC)} for ${withUnit(formatNumber(scm.evaporator.forewarmHoldS), 's')}`),
    effect1: (scm) => effectStep(scm, 0),
    effect2: (scm) => effectStep(scm, 1, scm.sugar.syrupKgPerH > 0 ? t` · ${kgPerH(scm.sugar.syrupKgPerH)} of syrup in` : ''),
    effect3: (scm) => effectStep(scm, 2),
    densityMeter: (scm) => {
      const { mode, sugarRatioPct } = scm.evaporator;
      const ratio = t`${pct(sugarRatioPct, 1)} sugar in its water`;
      switch (mode) {
        case 'production':
          return { text: t`Forward: ${ratio}`, state: 'flow' };
        case 'starting':
          return { text: t`Round again until ${RATIO_LIMITS}: ${ratio}`, state: 'warn' };
        case 'recirculating':
          return { text: t`Held back: ${ratio}, outside ${RATIO_LIMITS}`, state: 'bad' };
        default:
          return evaporatorStep(scm, '');
      }
    },
    steam: ({ energy }) => (energy.steamKgPerH > 0 ? { text: t`${kgPerH(energy.steamKgPerH)} of steam`, state: 'flow' } : { text: tr('Shut: no steam'), state: 'idle' }),
  },
  19: {
    flashCooler: ({ cooling }) => (cooling.flowKgPerH > 0 ? { text: t`${kgPerH(cooling.flowKgPerH)}, out at ${degC(cooling.outletC)}`, state: 'flow' } : { text: tr('Nothing comes forward'), state: 'idle' }),
    seedDoser: ({ cooling }) => {
      if (!(cooling.flowKgPerH > 0)) return { text: t`Set to ${pct(cooling.seedPct, 2)}, none dosed`, state: 'idle' };
      const text = t`${kgPerH(cooling.seedKgPerH, 1)} · gives crystals of ${um(cooling.crystalUm)}`;
      return cooling.crystalUm > cooling.smoothMaxUm ? { text: t`${text}, over ${withUnit(formatNumber(cooling.smoothMaxUm), 'µm')}`, state: 'warn' } : { text, state: 'flow' };
    },
    toTank: ({ cooling, tanks }) => {
      const i = tanks.findIndex((tank) => tank.state === 'filling');
      if (i < 0) return { text: tr('No tank fills'), state: 'idle' };
      return { text: t`Tank ${i + 1} · ${scmTankPct(tanks[i])} full`, state: cooling.flowKgPerH > 0 ? 'flow' : 'hold' };
    },
  },
  20: {
    tank1: ({ tanks }, { timeS }) => tankStep(tanks[0], timeS),
    tank2: ({ tanks }, { timeS }) => tankStep(tanks[1], timeS),
    tank3: ({ tanks }, { timeS }) => tankStep(tanks[2], timeS),
    tank4: ({ tanks }, { timeS }) => tankStep(tanks[3], timeS),
    toFiller: ({ canning, tanks }) => {
      const i = tanks.findIndex((tank) => tank.state === 'emptying');
      if (i < 0) return canning.state === 'starved' ? { text: tr('No tank is ready: the filler waits'), state: 'warn' } : { text: tr('No tank feeds it now'), state: 'idle' };
      return canning.state === 'running' ? { text: t`Tank ${i + 1} at ${degC(tanks[i].tempC)}`, state: 'flow' } : { text: t`Tank ${i + 1}, while the filler stands`, state: 'hold' };
    },
  },
  21: {
    depalletizer: (scm) => station(scm, t`${pct(scm.canning.supply.cansPct)} of its cans left`),
    sterilizer: (scm) => station(scm, t`${formatNumber(perMinute(scm.canning.cansPerH))} cans a minute`),
    filler: (scm) => {
      const { rpm, lastFillG } = scm.canning.filler;
      return station(scm, `${withUnit(formatNumber(rpm, 1), 'rpm')}${lastFillG === null ? '' : t` · last can ${withUnit(formatNumber(lastFillG, 1), 'g')}`}`);
    },
    lidFeed: (scm) => station(scm, t`${pct(scm.canning.supply.lidsPct)} of its lids left`),
    seamer: (scm) => station(scm, t`${withUnit(formatNumber(scm.canning.seamer.rpm, 1), 'rpm')} · ${formatNumber(scm.canning.seamer.heads)} heads`),
    checkweigher: (scm) => station(scm, t`passes ${FILL_LIMITS} · ${count(scm.canning.rejects.underFill + scm.canning.rejects.overFill, msg('can'))} pushed off`),
    labeller: (scm) => station(scm, scm.canning.currentBatch ? t`batch ${scm.canning.currentBatch.code}` : tr('no batch yet')),
    seamBench: ({ canning }, { timeS }) => {
      const { seams, ok, nextTeardownS } = canning.seamer;
      if (seams.length === 0) return { text: tr('No teardown yet'), state: 'idle' };
      const found = t`lowest overlap ${pct(leastOf(seams, 'overlapPct'))}`;
      if (!ok) return { text: t`Failed: ${found}`, state: 'bad' };
      return { text: nextTeardownS === null ? t`Passed: ${found}` : t`Passed: ${found} · next in ${formatDuration(Math.max(0, nextTeardownS - timeS))}`, state: canning.state === 'running' ? 'flow' : 'hold' };
    },
  },
  22: {
    trayPacker: (scm) => station(scm, t`${formatNumber(scm.store.traysMade)} trays packed`),
    palletizer: (scm) => {
      const { openTrays } = scm.store;
      const { traysPerPallet } = SCM.store;
      const layer = Math.min(PALLET_LAYERS, Math.floor(openTrays / (traysPerPallet / PALLET_LAYERS)) + 1);
      return station(scm, t`layer ${layer} of ${PALLET_LAYERS} · ${formatNumber(openTrays)} of ${formatNumber(traysPerPallet)} trays`);
    },
    rack: (scm) => {
      const { text, status } = scmPlacesText(scm);
      return { text, state: scm.store.batches.length === 0 ? 'idle' : fromStatus(status, 'hold') };
    },
    release: (scm, { timeS }) => {
      const { text, status } = scmReleaseText(scm, timeS);
      return { text, state: fromStatus(status, 'hold') };
    },
    dock: (scm, { timeS }) => {
      const { truck } = scm.store;
      return { text: scmTruckText(scm, timeS).text, state: truck === null ? 'idle' : truck.state === 'loading' ? 'flow' : 'hold' };
    },
  },
};

/** How fast the product moves through each stage now, as a share of its full rate. */
function rateFrac(stage: ScmStageId, { milk, cooling, canning }: ScmSnapshot): number {
  const milkFrac = milk.milkKgPerH / SCM.evaporator.milkKgPerH;
  const canFrac = canning.cansPerH / SCM.filler.rateCansPerH;
  switch (stage) {
    case 17:
    case 18:
      return milkFrac;
    case 19:
      return cooling.flowKgPerH > 0 ? milkFrac : 0;
    case 20:
      // One tank fills while another feeds the filler.
      return Math.max(milkFrac, canFrac);
    case 21:
    case 22:
      return canFrac;
  }
}

/** Every step's reading key, by stage: what the tests hold scmFlow.json to. */
export const SCM_FLOW_READERS: Readonly<Record<ScmStageId, readonly string[]>> = Object.fromEntries(
  SCM_STAGE_IDS.map((stage) => [stage, Object.keys(READERS[stage])]),
) as unknown as Record<ScmStageId, readonly string[]>;

/** One of the line's stages' process flow now, or null for a snapshot without the line. */
export function scmProcessFlow(stage: ScmStageId, snapshot: Snapshot): FlowView<ScmStageId> | null {
  const scm = scmOf(snapshot);
  if (!scm) return null;
  const readers = READERS[stage];
  const steps = (SCM_FLOW.get(stage) ?? []).map((info): FlowStepView => ({ ...info, ...(readers[info.id]?.(scm, snapshot) ?? { text: NO_VALUE, state: 'idle' as const }) }));
  return { stage, steps, rateFrac: flowRate(rateFrac(stage, scm)) };
}

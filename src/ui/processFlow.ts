// The process flow of a yogurt or a condensed milk stage, step by step (phases 22 and 32): the stage's equipment in flow
// order, with the live reading at each step and the step's state, drawn in the stage's panel as a track whose dots run at
// the live flow. This file holds the yogurt line's readings (src/data/yogurtFlow.json gives its steps, process's text)
// and the panel part; the condensed milk line's are in scmFlow.ts, and what the two share, the states among it, in
// flowParts.ts.
import { fracToPct, isScmStage, YOGURT_STAGE_IDS, type FermentTank, type PlantConfig, type ScmStageId, type Snapshot, type YogurtSnapshot, type YogurtStageId } from '../contracts';
import plantJson from '../data/plant.json';
import flowJson from '../data/yogurtFlow.json';
import { msg, t, tr } from '../i18n';
import { coldChainOf, coldRoomText, reefersText } from './coldChainRows';
import { el, setText } from './dom';
import { dotPeriodS, flowRate, fromStatus, parseFlow, type FlowState, type FlowStepInfo, type FlowStepView, type FlowView, type Reading } from './flowParts';
import { formatDuration, formatNumber, NO_VALUE, withUnit } from './format';
import { SCM_FLOW, scmProcessFlow } from './scmFlow';
import type { PanelPart } from './stagePanel';
import { tankText } from './yogurtRows';

export { dotPeriodS, FLOW_STATES, type FlowState, type FlowStepInfo, type FlowStepView, type FlowView } from './flowParts';

const PLANT: PlantConfig = plantJson;
const Y = PLANT.yogurt;
/** The palletizer's layers a pallet (phase 24, scene palletLine.ts): 8 trays a layer, 15 layers. */
const PALLET_LAYERS = 15;

/** The stages whose panel shows a process flow: the yogurt line's and the condensed milk line's. */
export type FlowStageId = YogurtStageId | ScmStageId;

/** Checks src/data/yogurtFlow.json: each yogurt stage once, its steps with ids unique in it, a name and a sentence. */
export const parseYogurtFlow = (json: unknown): ReadonlyMap<YogurtStageId, readonly FlowStepInfo[]> => parseFlow(json, 'yogurtFlow.json', YOGURT_STAGE_IDS, 'yogurt');

export const YOGURT_FLOW: ReadonlyMap<YogurtStageId, readonly FlowStepInfo[]> = parseYogurtFlow(flowJson);

const yogurtOf = (snapshot: Snapshot): YogurtSnapshot | undefined => (snapshot as Partial<Snapshot>).yogurt;
const pct = (value: number, decimals = 0): string => withUnit(formatNumber(value, decimals), '%');
const lph = (value: number): string => withUnit(formatNumber(value), 'L/h');
const degC = (value: number, decimals = 1): string => withUnit(formatNumber(value, decimals), '°C');
const levelPct = (tank: { levelL: number; capacityL: number }): number => fracToPct(tank.capacityL > 0 ? tank.levelL / tank.capacityL : 0);

type Readers = Readonly<Record<string, (yogurt: YogurtSnapshot, snapshot: Snapshot) => Reading>>;

/** A tank's step: moving while it fills or empties, holding while it ferments or waits, red while held (D30). */
function tankReading(tank: FermentTank | undefined, timeS: number): Reading {
  if (!tank) return { text: NO_VALUE, state: 'idle' };
  const { text, status } = tankText(tank, timeS);
  if (tank.held) return { text: t`Held: its pH stalled at ${formatNumber(tank.ph, 2)}`, state: 'bad' };
  if (tank.state === 'filling' || tank.state === 'emptying') return { text, state: 'flow' };
  if (tank.state === 'fermenting' || tank.state === 'ready') return { text, state: 'hold' };
  return { text, state: fromStatus(status) };
}

/** Line P8's stations share one state: moving while it runs, red while it stands for an interlock. */
function p8State(yogurt: YogurtSnapshot): FlowState {
  switch (yogurt.p8.state) {
    case 'running':
      return 'flow';
    case 'stopped':
      return 'bad';
    case 'starved':
    case 'cleaning':
    case 'sterilizing':
      return 'warn';
    default:
      return 'idle';
  }
}

const STOP_TEXT = { running: msg('Running'), idle: msg('Standing ready'), cleaning: msg('Cleaning in place'), sterilizing: msg('Sterilizing (SIP)'), starved: msg('Waiting for the buffer'), stopped: msg('Stopped') } as const;
/** What stopped it, in few words: the stage's own row says the rest. */
const STOP_PLACE = { hepa: msg('the HEPA cabin'), cups: msg('the cup magazine'), foils: msg('the foil magazine') } as const;
/** A station's reading while P8 runs, or what P8 does instead. */
function station(yogurt: YogurtSnapshot, running: string): Reading {
  const state = p8State(yogurt);
  const { p8 } = yogurt;
  if (state === 'flow') return { text: running, state };
  const why = p8.state === 'stopped' && p8.stopReason ? t`Stopped: ${tr(STOP_PLACE[p8.stopReason])}` : tr(STOP_TEXT[p8.state]);
  return { text: why, state };
}

/** What a tank whose valves are open does. */
const VALVE_WORK = { filling: msg('filling'), emptying: msg('emptying'), cleaning: msg('cleaning') } as const;

const READERS: Readonly<Record<YogurtStageId, Readers>> = {
  11: {
    silo: (y) => ({ text: t`${pct(levelPct(y.mix.tanks.silo))} full · ${degC(Y.silo.tempC, 0)}`, state: y.mix.flowLph > 0 ? 'flow' : y.mix.tanks.silo.levelL > 0 ? 'hold' : 'idle' }),
    standardize: (y) => ({ text: t`${pct(y.mix.fatPct, 1)} fat in the mix`, state: y.mix.flowLph > 0 ? 'flow' : 'idle' }),
    powder: (y) => ({ text: t`${withUnit(formatNumber(y.mix.powderKgPerT, 1), 'kg')} a tonne · SNF ${pct(y.mix.snfPct, 1)}`, state: y.mix.flowLph > 0 ? 'flow' : 'idle' }),
    stabilizer: (y) => ({ text: t`${pct(Y.mix.stabilizerPct, 1)} · dry matter ${pct(y.mix.fatPct + y.mix.snfPct + Y.mix.stabilizerPct, 1)}`, state: y.mix.flowLph > 0 ? 'flow' : 'idle' }),
    mixTank: (y) => {
      const level = levelPct(y.mix.tanks.mixTank);
      const moving = y.mix.flowLph > 0 || y.heat.flowLph > 0;
      return { text: t`${pct(level)} full · ${lph(y.mix.flowLph)} in`, state: moving ? 'flow' : level > 0 ? 'hold' : 'idle' };
    },
  },
  12: {
    deaerator: (y) => heatStep(y, lph(y.heat.flowLph)),
    homogenizer: (y, s) => heatStep(y, withUnit(formatNumber(s.stages[12].values.homogenizerBar ?? Y.homogenizer.bar), 'bar')),
    heating: (y) => heatStep(y, t`out at ${degC(y.heat.outletC)}`),
    // Phase 25: the steam the hot-water set takes, which the 3D view's steam valve opens to.
    hotWater: (y) => {
      const steamKgPerH = y.energy?.steamKgPerH ?? 0;
      if (steamKgPerH > 0) return { text: t`${withUnit(formatNumber(steamKgPerH), 'kg/h')} of steam into the circuit`, state: 'flow' };
      return y.heat.mode === 'cleaning' ? { text: tr('Cleaning in place (the wing\'s CIP)'), state: 'warn' } : { text: tr('Standing: no steam'), state: 'idle' };
    },
    holdingCell: (y) => heatStep(y, t`${formatDuration(y.heat.holdS)} · ${pct(y.heat.denatPct)} of the whey protein denatured`),
    divertValve: (y) => {
      switch (y.heat.mode) {
        case 'production':
          return { text: t`Forward: ${degC(y.heat.outletC)}, over ${degC(Y.heat.divertBelowC, 0)}`, state: 'flow' };
        case 'divert':
          return { text: t`Diverting: the mix under ${degC(Y.heat.divertBelowC, 0)} or held too short`, state: 'bad' };
        case 'cleaning':
          return { text: t`Cleaning after a divert · ${formatDuration(y.heat.modeRemainingS ?? 0)} left`, state: 'warn' };
        default:
          return { text: tr('Closed: no mix flows'), state: 'idle' };
      }
    },
    reprocess: (y) => {
      const text = t`${withUnit(formatNumber(y.heat.reprocessTank.levelL), 'L')} of ${withUnit(formatNumber(y.heat.reprocessTank.capacityL), 'L')}`;
      if (y.heat.mode === 'divert') return { text: t`${text} · filling`, state: 'bad' };
      if (y.heat.reprocessTank.levelL > 0) return { text: t`${text} · to rework`, state: 'warn' };
      return { text: tr('Empty: nothing diverts'), state: 'skip' };
    },
    cooling: (y) =>
      y.heat.mode === 'production'
        ? { text: t`out at ${degC(y.ferment.tempC, 0)} to the culture`, state: 'flow' }
        : { text: y.heat.mode === 'divert' ? tr('Nothing goes forward') : tr('No mix flows'), state: 'idle' },
  },
  13: {
    inoculation: (y) =>
      y.heat.mode === 'production' && y.heat.flowLph > 0
        ? { text: t`${lph(y.heat.flowLph)} at ${degC(y.ferment.tempC, 0)}`, state: 'flow' }
        : { text: tr('No mix to inoculate'), state: 'idle' },
    // Phase 25: the valves the 3D view opens, the tank that fills, the one that empties and any that cleans.
    valveMatrix: (y) => {
      const open = y.ferment.tanks.flatMap((tank, i) => (tank.state === 'filling' || tank.state === 'emptying' || tank.state === 'cleaning' ? [t`tank ${i + 1} ${tr(VALVE_WORK[tank.state])}`] : []));
      if (open.length === 0) return y.product.route === 'set' ? { text: tr('All shut: set yogurt passes the tanks by'), state: 'skip' } : { text: tr('All shut'), state: 'idle' };
      const moving = y.ferment.tanks.some((tank) => tank.state === 'filling' || tank.state === 'emptying');
      return { text: open.join(' · '), state: moving ? 'flow' : 'warn' };
    },
    setRoute: (y) => {
      if (y.product.route !== 'set') return { text: tr('Not this shift: its yogurt is stirred'), state: 'skip' };
      return y.heat.mode === 'production' ? { text: tr('Set mix to the buffer, warm'), state: 'flow' } : { text: tr('Set yogurt this shift; no mix flows'), state: 'idle' };
    },
    tank1: (y, s) => tankReading(y.ferment.tanks[0], s.timeS),
    tank2: (y, s) => tankReading(y.ferment.tanks[1], s.timeS),
    tank3: (y, s) => tankReading(y.ferment.tanks[2], s.timeS),
  },
  14: {
    smoothing: (y) => stirredStep(y, () => t`${lph(Math.max(0, y.buffer.inflowLph * (1 - y.buffer.fruitDosePct / 100)))} from the ready tank`),
    cooler: (y) => stirredStep(y, () => t`out at ${degC(y.buffer.coolerOutletC ?? Y.cooling.outletC, 0)}`),
    fruit: (y) => {
      if (!y.product.fruit) return { text: tr('No fruit in this shift\'s product'), state: 'skip' };
      return y.buffer.fruitDosePct > 0 ? { text: t`${pct(y.buffer.fruitDosePct)} of the flow`, state: 'flow' } : { text: tr('Fruit recipe; nothing flows now'), state: 'idle' };
    },
    buffer: (y) => {
      const { buffer } = y;
      const level = levelPct(buffer);
      const text = t`${pct(level)} full · ${lph(buffer.inflowLph)} in, ${lph(buffer.outflowLph)} to P8`;
      if (buffer.changeover) return { text: t`${text} · changeover`, state: 'warn' };
      if (buffer.waitS !== null && buffer.waitS !== undefined && buffer.waitS > 0.8 * Y.buffer.setMaxWaitS) return { text: t`${text} · set mix waited ${formatDuration(buffer.waitS)}`, state: 'warn' };
      if (buffer.outflowLph > 0 || buffer.inflowLph > 0) return { text, state: 'flow' };
      return { text, state: level > 0 ? 'hold' : 'idle' };
    },
  },
  15: {
    denester: (y) => (y.p8.stopReason === 'cups' && y.p8.state === 'stopped' ? { text: tr('Stopped: the cup magazine is empty'), state: 'bad' } : station(y, t`cup magazine ${pct(y.p8.magazines?.cupsPct ?? 100)}`)),
    decontamination: (y) => {
      const pa = y.p8.hepaPa;
      if (pa !== undefined && pa < Y.p8.hepa.minPa) return { text: t`HEPA cabin +${formatNumber(pa, 1)} Pa, under +${Y.p8.hepa.minPa} Pa`, state: 'bad' };
      return station(y, t`UV-C on · HEPA cabin +${formatNumber(pa ?? Y.p8.hepa.normalPa, 1)} Pa`);
    },
    filler: (y) => station(y, t`last cup ${withUnit(formatNumber(y.p8.lastFillG ?? Y.p8.fill.targetG, 1), 'g')} · ${formatNumber(y.p8.cyclesPerMin ?? 0)} cycles a min`),
    lidder: (y) => {
      const seal = y.p8.seal;
      const outside = seal !== undefined && (seal.tempC < Y.p8.seal.minTempC || seal.tempC > Y.p8.seal.maxTempC);
      const reading = station(y, t`seal ${degC(seal?.tempC ?? Y.p8.seal.tempC, 0)} · foils ${pct(y.p8.magazines?.foilsPct ?? 100)}`);
      return outside && reading.state === 'flow' ? { text: t`${reading.text}, outside ${Y.p8.seal.minTempC}–${Y.p8.seal.maxTempC} °C`, state: 'warn' } : reading;
    },
    coder: (y) => station(y, y.p8.currentBatch ? t`batch ${y.p8.currentBatch.code}` : tr('no batch yet')),
    checkweigher: (y) => station(y, t`${formatNumber((y.p8.rejects?.underFill ?? 0) + (y.p8.rejects?.overFill ?? 0))} cups rejected`),
    metal: (y) => station(y, t`${formatNumber(y.p8.rejects?.metal ?? 0)} cups rejected`),
    vision: (y) => station(y, t`${formatNumber(y.p8.rejects?.vision ?? 0)} cups rejected`),
    sealTest: (y, s) => {
      const tests = y.p8.sealTests;
      const tally = tests ? t`${formatNumber(tests.passed)} passed, ${formatNumber(tests.failed)} failed` : NO_VALUE;
      const held = y.p8.rejects?.sealHold ?? 0;
      if (held > 0 && tests && tests.failed > 0) return { text: t`${tally} · ${formatNumber(held)} cups held`, state: 'warn' };
      const next = y.p8.nextSealTestS;
      return y.p8.state === 'running' && next !== null && next !== undefined ? { text: t`${tally} · next in ${formatDuration(Math.max(0, next - s.timeS))}`, state: 'flow' } : { text: tally, state: 'idle' };
    },
  },
  16: {
    trayPacker: (y) => station(y, t`${formatNumber(y.coldChain.trays?.openCups ?? 0)} of ${Y.coldChain.cupsPerTray} cups in the open tray`),
    palletizer: (y) => {
      const trays = y.coldChain.trays?.openTrays ?? 0;
      const layer = Math.min(PALLET_LAYERS, Math.floor(trays / (Y.coldChain.traysPerPallet / PALLET_LAYERS)) + 1);
      return station(y, t`layer ${layer} of ${PALLET_LAYERS} · ${formatNumber(trays)} of ${Y.coldChain.traysPerPallet} trays`);
    },
    wrapper: (y, s) => {
      // The newest pallet closed is the last the wrapper took: what is on it, and when it closed (the sim keeps no wrap time).
      const newest = (y.coldChain.pallets ?? []).reduce<NonNullable<YogurtSnapshot['coldChain']['pallets']>[number] | null>((most, pallet) => (!most || pallet.id > most.id ? pallet : most), null);
      if (!newest) return { text: tr('No pallet yet'), state: 'idle' };
      const agoS = Math.max(0, s.timeS - newest.closedS);
      const text = t`last: pallet ${newest.id} of ${newest.batch}, ${formatNumber(newest.trays)} trays · closed ${formatDuration(agoS)} ago`;
      // Busy while pallets come: one closes about every 8 min at P8's rate.
      return { text, state: y.p8.state === 'running' ? 'flow' : 'idle' };
    },
    warmRoom: (y) => {
      const { pallets, capacity } = y.coldChain.warmRoom;
      if (pallets === 0) return { text: y.product.route === 'set' ? tr('Empty') : tr('Empty: stirred yogurt skips it'), state: y.product.route === 'set' ? 'idle' : 'skip' };
      return { text: t`${formatNumber(pallets)} of ${formatNumber(capacity ?? Y.coldChain.warmRoomPallets)} pallets at ${degC(Y.coldChain.warmRoomC, 0)}`, state: 'hold' };
    },
    chiller: (y) => {
      const { pallets, capacity, airC } = y.coldChain.chiller;
      return { text: t`${formatNumber(pallets)} of ${formatNumber(capacity ?? Y.coldChain.chillerPallets)} pallets · air ${degC(airC ?? Y.coldChain.chillerAirC, 0)}`, state: pallets > 0 ? 'hold' : 'idle' };
    },
    coldRoom: (_y, s) => {
      const { text, status } = coldRoomText(coldChainOf(s));
      return { text, state: fromStatus(status, 'hold') };
    },
    reefers: (y, s) => {
      const { text } = reefersText(coldChainOf(s), s.timeS);
      const reefers = y.coldChain.reefers ?? [];
      return { text, state: reefers.some((reefer) => reefer.state === 'loading') ? 'flow' : reefers.length > 0 ? 'hold' : 'idle' };
    },
  },
};

/** A step of the heat treatment: moving in production, red in a divert, amber while the line cleans. */
function heatStep(yogurt: YogurtSnapshot, running: string): Reading {
  switch (yogurt.heat.mode) {
    case 'production':
      return { text: running, state: 'flow' };
    case 'divert':
      return { text: t`${running} · to the reprocess tank`, state: 'bad' };
    case 'cleaning':
      return { text: tr('Cleaning in place (the wing\'s CIP)'), state: 'warn' };
    default:
      return { text: tr('No mix flows'), state: 'idle' };
  }
}

/** A step stirred yogurt takes from the ready tank to the buffer; set yogurt skips it. */
function stirredStep(yogurt: YogurtSnapshot, running: () => string): Reading {
  if (yogurt.product.route === 'set') return { text: tr('Set yogurt skips it'), state: 'skip' };
  const flowing = yogurt.buffer.inflowLph > 0 && yogurt.ferment.tanks.some((tank) => tank.state === 'emptying');
  return flowing ? { text: running(), state: 'flow' } : { text: tr('Waiting for a ready tank'), state: 'idle' };
}

/** How fast the product moves through each stage now, as a share of its full rate. */
function rateFrac(stage: YogurtStageId, yogurt: YogurtSnapshot): number {
  switch (stage) {
    case 11:
      return yogurt.mix.flowLph / Y.mix.capacityLph;
    case 12:
    case 13:
      return yogurt.heat.flowLph / Y.mix.capacityLph;
    case 14:
      return yogurt.buffer.inflowLph / Y.cooling.flowLph;
    case 15:
    case 16:
      return yogurt.p8.state === 'running' ? (yogurt.p8.cupsPerH ?? 0) / Y.p8.rateCupsPerH : 0;
  }
}

/** Every step's reading key, by stage: what the tests hold yogurtFlow.json to. */
export const FLOW_READERS: Readonly<Record<YogurtStageId, readonly string[]>> = Object.fromEntries(
  YOGURT_STAGE_IDS.map((stage) => [stage, Object.keys(READERS[stage])]),
) as unknown as Record<YogurtStageId, readonly string[]>;

/** A stage's process flow now, or null for a snapshot without its line. */
export function processFlow(stage: FlowStageId, snapshot: Snapshot): FlowView | null {
  if (isScmStage(stage)) return scmProcessFlow(stage, snapshot);
  const yogurt = yogurtOf(snapshot);
  if (!yogurt) return null;
  const readers = READERS[stage];
  const steps = (YOGURT_FLOW.get(stage) ?? []).map((info): FlowStepView => {
    const read = readers[info.id];
    const reading = read ? read(yogurt, snapshot) : { text: NO_VALUE, state: 'idle' as const };
    return { ...info, ...reading };
  });
  return { stage, steps, rateFrac: flowRate(rateFrac(stage, yogurt)) };
}

/**
 * The panel part (stagePanel.ts parts): "Process flow", each step a node on the track with its name, its reading and
 * what happens there. The track's dots run where the product moves, at dotPeriodS, and stop while the sim is paused.
 */
export function createProcessFlow(host: HTMLElement, stage: FlowStageId): PanelPart {
  const section = el('section', 'p-flow');
  section.dataset.testid = 'process-flow';
  section.dataset.stage = String(stage);
  const titleId = `process-flow-title-${stage}`;
  const title = el('h3', 'eyebrow', tr('Process flow'));
  title.id = titleId;
  section.setAttribute('aria-labelledby', titleId);
  const list = el('ol', 'flow-steps');
  section.append(title, list);
  const infos = isScmStage(stage) ? SCM_FLOW.get(stage) : YOGURT_FLOW.get(stage);
  const rows = (infos ?? []).map((info) => {
    const item = el('li', info.branch ? 'flow-step flow-branch' : 'flow-step');
    item.dataset.step = info.id;
    item.dataset.state = 'idle';
    const node = el('span', 'flow-node');
    node.setAttribute('aria-hidden', 'true');
    const body = el('div', 'flow-body');
    const reading = el('span', 'flow-reading', NO_VALUE);
    body.append(el('strong', 'flow-name', tr(info.name)), ' ', reading, el('p', 'flow-does', tr(info.does)));
    item.append(node, body);
    list.append(item);
    return { info, item, reading };
  });
  host.append(section);
  let shownPeriod = '';
  return {
    update(snapshot) {
      const view = processFlow(stage, snapshot);
      if (!view) return;
      const paused = snapshot.paused ? 'true' : 'false';
      if (section.dataset.paused !== paused) section.dataset.paused = paused;
      const period = `${dotPeriodS(view.rateFrac).toFixed(2)}s`;
      if (period !== shownPeriod) {
        shownPeriod = period;
        section.style.setProperty('--flow-s', period);
      }
      view.steps.forEach((step, i) => {
        const row = rows[i];
        if (!row) return;
        if (row.item.dataset.state !== step.state) row.item.dataset.state = step.state;
        setText(row.reading, step.text);
      });
    },
    dispose() {
      section.remove();
    },
  };
}

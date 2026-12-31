// The sweetened condensed milk line's states in words (phase 32, D34–D38), for the panels of stages 17–22: the milk and
// the syrup with their silos; the evaporator, its sugar ratio, its effects and its next clean; the flash cooler and the
// crystals its seed gives; each crystallizing tank; the canning line with its Elmar filler and Angelus seamer, the last
// fill, the last seam teardown and the supplies; and the can store. Every function takes the snapshot's scm part, or
// undefined for an older snapshot ("—").
import {
  fracToPct,
  hToS,
  sToMin,
  type PlantConfig,
  type ScmCanningSnapshot,
  type ScmEvaporatorMode,
  type ScmSeam,
  type ScmSnapshot,
  type ScmStopReason,
  type ScmStoreBatch,
  type ScmTank,
  type Snapshot,
} from '../contracts';
import plantJson from '../data/plant.json';
import { msg, t, tr } from '../i18n';
import { formatDay, formatDuration, formatLongDuration, formatNumber, formatSimTime, NO_VALUE, withUnit } from './format';
import type { StateText } from './liquidRows';

const SCM: PlantConfig['scm'] = plantJson.scm;
const { seam } = SCM.seamer;
const NONE: StateText = { text: NO_VALUE, status: 'idle' };

/** The condensed milk part of a snapshot, or undefined for one without the line. */
export const scmOf = (snapshot: Snapshot): ScmSnapshot | undefined => (snapshot as Partial<Snapshot>).scm;

export const pct = (value: number, decimals = 0): string => withUnit(formatNumber(value, decimals), '%');
export const degC = (value: number, decimals = 0): string => withUnit(formatNumber(value, decimals), '°C');
export const kgPerH = (value: number, decimals = 0): string => withUnit(formatNumber(value, decimals), 'kg/h');
export const um = (value: number): string => withUnit(formatNumber(value, 1), 'µm');
export const count = (value: number, one: string, many = `${one}s`): string => `${formatNumber(value)} ${tr(formatNumber(value) === '1' ? one : many)}`;
/** An hourly rate by the minute: 12,600 cans an hour are 210 a minute. */
export const perMinute = (perH: number): number => perH / sToMin(hToS(1));
/** The sugar ratio's limits, "62.5–64.5 %" (D35, H140). */
export const RATIO_LIMITS = `${formatNumber(SCM.recipe.sugarRatioMinPct, 1)}–${pct(SCM.recipe.sugarRatioMaxPct, 1)}`;
/** The checkweigher's limits, "385–411 g". */
export const FILL_LIMITS = `${formatNumber(SCM.filler.fill.underBelowG)}–${withUnit(formatNumber(SCM.filler.fill.overAboveG), 'g')}`;

/* stage 17 */

/** The raw milk drawn, and the cream the separator takes off it: "14,189 L/h · 189 L/h of it leaves as cream". */
export function scmRawMilkText(scm: ScmSnapshot | undefined): StateText {
  if (!scm) return NONE;
  const { rawLph, milkKgPerH } = scm.milk;
  if (!(rawLph > 0)) return { text: tr('None drawn: the evaporator takes no new milk'), status: 'idle' };
  // A litre of milk counts as a kilogram (D13).
  return { text: t`${withUnit(formatNumber(rawLph), 'L/h')} · ${withUnit(formatNumber(rawLph - milkKgPerH), 'L/h')} of it leaves as cream`, status: 'ok' };
}

/** The syrup on its way to the evaporator: "4,200 kg/h at 85 °C, into effect 2". */
export function scmSyrupText(scm: ScmSnapshot | undefined): StateText {
  if (!scm) return NONE;
  const { syrupKgPerH, syrupC } = scm.sugar;
  if (!(syrupKgPerH > 0)) return { text: tr('None drawn: the evaporator takes no syrup'), status: 'idle' };
  return { text: t`${kgPerH(syrupKgPerH)} at ${degC(syrupC)}, into effect ${SCM.evaporator.syrupEffect}`, status: 'ok' };
}

const siloText = (level: number, capacity: number, unit: string, call: string): StateText => ({
  text: t`${formatNumber(level)} of ${withUnit(formatNumber(capacity), unit)} · ${call}`,
  status: level > 0 ? 'ok' : 'bad',
});

/** "36,000 of 60,000 L · next tanker under 50 %". */
export const scmMilkSiloText = (scm: ScmSnapshot | undefined): StateText =>
  scm ? siloText(scm.milk.silo.levelL, scm.milk.silo.capacityL, 'L', t`next tanker under ${pct(fracToPct(SCM.silo.tankerBelowFrac))}`) : NONE;

/** "36,000 of 60,000 kg · next delivery under 40 %". */
export const scmSugarSiloText = (scm: ScmSnapshot | undefined): StateText =>
  scm ? siloText(scm.sugar.silo.levelKg, scm.sugar.silo.capacityKg, 'kg', t`next delivery under ${pct(fracToPct(SCM.sugar.deliveryBelowFrac))}`) : NONE;

/* stage 18 */

const EVAPORATOR_MODES: Readonly<Record<ScmEvaporatorMode, StateText>> = {
  production: { text: msg('Sending condensed milk forward'), status: 'ok' },
  starting: { text: msg('Starting: its milk goes round until it is thick enough'), status: 'warn' },
  recirculating: { text: msg('Held back: the sugar ratio is out of its limits'), status: 'bad' },
  standby: { text: msg('Standing by: every crystallizing tank is in use'), status: 'idle' },
  cleaning: { text: msg('Cleaning'), status: 'warn' },
};

/** What the evaporator does, with the time left in a clean: "Cleaning · 2 h 10 min left". */
export function scmEvaporatorText(scm: ScmSnapshot | undefined): StateText {
  const mode = scm && (EVAPORATOR_MODES[scm.evaporator.mode] as StateText | undefined);
  if (!mode) return NONE;
  if (scm.evaporator.mode !== 'cleaning') return { ...mode, text: tr(mode.text) };
  return { text: t`${tr(mode.text)} · ${formatDuration(scm.evaporator.modeRemainingS)} left`, status: mode.status };
}

/** The sugar in the milk's water against its limits: "63.6 % · goes forward at 62.5–64.5 %"; red once it holds the milk back. */
export function scmRatioText(scm: ScmSnapshot | undefined): StateText {
  if (!scm) return NONE;
  const { sugarRatioPct, inLimits, mode } = scm.evaporator;
  if (!(sugarRatioPct > 0)) return { text: t`${NO_VALUE} · goes forward at ${RATIO_LIMITS}`, status: 'idle' };
  return { text: t`${pct(sugarRatioPct, 1)} · goes forward at ${RATIO_LIMITS}`, status: inLimits ? 'ok' : mode === 'starting' ? 'warn' : 'bad' };
}

/** The total solids the milk leaves each effect with: "17.2 → 44.1 → 74.0 %". */
export function scmEffectsText(scm: ScmSnapshot | undefined): StateText {
  if (!scm) return NONE;
  const { effects } = scm.evaporator;
  if (!effects.some((effect) => effect.solidsPct > 0)) return { text: tr('Nothing boils'), status: 'idle' };
  return { text: withUnit(effects.map((effect) => formatNumber(effect.solidsPct, 1)).join(' → '), '%'), status: 'ok' };
}

/** When it is cleaned next: "After 8 h 40 min more of production". */
export function scmNextCleanText(scm: ScmSnapshot | undefined): StateText {
  if (!scm) return NONE;
  const { mode, runSinceCleanS, runLimitS } = scm.evaporator;
  if (mode === 'cleaning') return { text: tr('Under way'), status: 'warn' };
  return { text: t`After ${formatDuration(Math.max(0, runLimitS - runSinceCleanS))} more of production`, status: 'idle' };
}

/** The evaporator's and the forewarmer's steam and the boiler's gas for it: "1,710 kg/h · gas 1,325 kW". */
export function scmSteamText(scm: ScmSnapshot | undefined): StateText {
  if (!scm) return NONE;
  const { steamKgPerH, gasKw } = scm.energy;
  if (!(steamKgPerH > 0)) return { text: tr('None now'), status: 'idle' };
  return { text: t`${kgPerH(steamKgPerH)} · gas ${withUnit(formatNumber(gasKw), 'kW')}`, status: 'ok' };
}

/* stage 19 */

/** The flash cooler: "6,000 kg/h, from 60 to 30 °C at once". */
export function scmFlashText(scm: ScmSnapshot | undefined): StateText {
  if (!scm) return NONE;
  const { flowKgPerH, inletC, outletC } = scm.cooling;
  if (!(flowKgPerH > 0)) return { text: tr('Standing: the evaporator sends nothing'), status: 'idle' };
  return { text: t`${kgPerH(flowKgPerH)}, from ${formatNumber(inletC)} to ${degC(outletC)} at once`, status: 'ok' };
}

/** How much of the lactose must settle once it is cold: "30.2 g of the 40.2 g in 100 g of water". */
export function scmLactoseText(scm: ScmSnapshot | undefined): StateText {
  if (!scm) return NONE;
  const { lactoseGPer100G, finalLactoseGPer100G } = scm.cooling;
  const settles = Math.max(0, lactoseGPer100G - finalLactoseGPer100G);
  return { text: t`${withUnit(formatNumber(settles, 1), 'g')} of the ${withUnit(formatNumber(lactoseGPer100G, 1), 'g')} in 100 g of water`, status: 'ok' };
}

/** What crystals of this size feel like: "9.3 µm · smooth, under 10 µm", amber for "12.7 µm · sandy, over 10 µm". */
export function crystalText(crystalUm: number, smoothMaxUm: number): StateText {
  const limit = withUnit(formatNumber(smoothMaxUm), 'µm');
  return crystalUm > smoothMaxUm ? { text: t`${um(crystalUm)} · sandy, over ${limit}`, status: 'warn' } : { text: t`${um(crystalUm)} · smooth, under ${limit}`, status: 'ok' };
}

/** The crystals the seed dosed now gives, as they feel. */
export const scmSmoothText = (scm: ScmSnapshot | undefined): StateText => (scm ? crystalText(scm.cooling.crystalUm, scm.cooling.smoothMaxUm) : NONE);

/* stage 20 */

export const scmTankPct = (tank: ScmTank): string => pct(fracToPct(tank.capacityKg > 0 ? tank.levelKg / tank.capacityKg : 0));

/**
 * A crystallizing tank in words: "Filling · 75 % · 22.4 °C, 43 % crystallized", "Crystallizing · 90 % done at 18.1 °C ·
 * ready in 2 h 05 min", "Ready · crystals of 9.2 µm", "Feeding the filler · 60 % left". `timeS` is the snapshot's clock.
 */
export function scmTankText(tank: ScmTank | undefined, timeS: number): StateText {
  if (!tank) return NONE;
  // Crystals the tongue would feel turn it amber wherever the milk stands.
  const status = tank.crystalUm > SCM.cooling.smoothMaxUm ? 'warn' : 'ok';
  switch (tank.state) {
    case 'empty':
      return { text: tr('Empty · rinsed, waiting to fill'), status: 'idle' };
    case 'filling':
      return { text: t`Filling · ${scmTankPct(tank)} · ${degC(tank.tempC, 1)}, ${pct(tank.crystallizedPct)} crystallized`, status };
    case 'crystallizing': {
      const ready = tank.readyAtS === null ? '' : t` · ready in ${formatDuration(Math.max(0, tank.readyAtS - timeS))}`;
      return { text: t`Crystallizing · ${pct(tank.crystallizedPct)} done at ${degC(tank.tempC, 1)}${ready}`, status };
    }
    case 'ready':
      return { text: t`Ready · crystals of ${um(tank.crystalUm)}`, status };
    case 'emptying':
      return { text: t`Feeding the filler · ${scmTankPct(tank)} left`, status };
    case 'cleaning':
      return { text: tr('Rinsing'), status: 'warn' };
    default:
      return NONE;
  }
}

/* stage 21 */

export const SCM_STOP_TEXT: Readonly<Record<ScmStopReason, string>> = {
  cans: msg('out of empty cans'),
  lids: msg('out of lids'),
  seam: msg('a seam failed its teardown'),
};

/** What the canning line does: "Running · 210 cans a minute", "Stopped: a seam failed its teardown · 25 min left". */
export function scmCanningText(canning: ScmCanningSnapshot | undefined): StateText {
  if (!canning) return NONE;
  const left = canning.remainingS > 0 ? t` · ${formatDuration(canning.remainingS)} left` : '';
  switch (canning.state) {
    case 'running':
      return { text: t`Running · ${count(perMinute(canning.cansPerH), msg('can'))} a minute`, status: 'ok' };
    case 'starved':
      return { text: tr('Waiting for milk · no crystallizing tank is ready'), status: 'warn' };
    case 'stopped':
      return { text: `${canning.stopReason ? t`Stopped: ${tr(SCM_STOP_TEXT[canning.stopReason] ?? canning.stopReason)}` : tr('Stopped')}${left}`, status: 'bad' };
    case 'cleaning':
      return { text: t`Daily clean${left}`, status: 'warn' };
    default:
      return NONE;
  }
}

/** The batch coded on the cans: "SCM-008-1 · 12,345 cans · best before day 373". */
export function scmBatchText(canning: ScmCanningSnapshot | undefined): StateText {
  if (!canning) return NONE;
  const batch = canning.currentBatch;
  if (!batch) return { text: tr('None yet'), status: 'idle' };
  return { text: t`${batch.code} · ${count(batch.cans, msg('can'))} · best before ${formatDay(batch.expiresS)}`, status: 'ok' };
}

/** The Elmar filler: "15.0 rpm · 14 pistons, stroke 79.9 mm"; the stroke stays set while it stands. */
export function scmFillerText(canning: ScmCanningSnapshot | undefined): StateText {
  if (!canning) return NONE;
  const { rpm, pistons, strokeMm } = canning.filler;
  const set = t`${formatNumber(pistons)} pistons, stroke ${withUnit(formatNumber(strokeMm, 1), 'mm')}`;
  return rpm > 0 ? { text: `${withUnit(formatNumber(rpm, 1), 'rpm')} · ${set}`, status: 'ok' } : { text: t`Standing · ${set}`, status: 'idle' };
}

/** The last can against the checkweigher's limits: "398.2 g · passes 385–411 g", amber outside them. */
export function scmFillText(canning: ScmCanningSnapshot | undefined): StateText {
  if (!canning) return NONE;
  const { lastFillG } = canning.filler;
  if (lastFillG === null) return { text: tr('No can yet'), status: 'idle' };
  const inside = lastFillG >= SCM.filler.fill.underBelowG && lastFillG <= SCM.filler.fill.overAboveG;
  return { text: `${withUnit(formatNumber(lastFillG, 1), 'g')} · ${inside ? tr('passes') : tr('rejected, outside')} ${FILL_LIMITS}`, status: inside ? 'ok' : 'warn' };
}

/** The cans thrown out, by cause: "Light 12 · heavy 0 · held for their seams 0"; amber once a teardown held cans. */
export function scmRejectsText(canning: ScmCanningSnapshot | undefined): StateText {
  if (!canning) return NONE;
  const { underFill, overFill, seamHold } = canning.rejects;
  return { text: t`Light ${formatNumber(underFill)} · heavy ${formatNumber(overFill)} · held for their seams ${formatNumber(seamHold)}`, status: seamHold > 0 ? 'warn' : 'ok' };
}

/** The Angelus seamer: "35.0 rpm · 6 heads, a can each a turn". */
export function scmSeamerText(canning: ScmCanningSnapshot | undefined): StateText {
  if (!canning) return NONE;
  const { rpm, heads } = canning.seamer;
  const set = t`${formatNumber(heads)} heads, a can each a turn`;
  return rpm > 0 ? { text: `${withUnit(formatNumber(rpm, 1), 'rpm')} · ${set}`, status: 'ok' } : { text: t`Standing · ${set}`, status: 'idle' };
}

/** Whether a head's seam meets the bench's two limits (H144). */
export const seamFails = (one: Pick<ScmSeam, 'overlapPct' | 'tightnessPct'>): boolean => one.overlapPct < seam.minOverlapPct || one.tightnessPct < seam.minTightnessPct;
/** The lowest reading of a teardown's cans, the one that counts. */
export const leastOf = (seams: readonly ScmSeam[], key: 'overlapPct' | 'tightnessPct'): number => Math.min(...seams.map((one) => one[key]));

/** The last can from each head cut open: "Passed day 8 · 10:00 · overlap 63 % or more, tightness 86 %", or the heads that failed. */
export function scmTeardownText(canning: ScmCanningSnapshot | undefined): StateText {
  if (!canning) return NONE;
  const { seams, ok, lastTeardownS } = canning.seamer;
  if (seams.length === 0) return { text: tr('None yet'), status: 'idle' };
  const when = formatSimTime(lastTeardownS);
  if (ok) return { text: t`Passed ${when} · overlap ${pct(leastOf(seams, 'overlapPct'))} or more, tightness ${pct(leastOf(seams, 'tightnessPct'))}`, status: 'ok' };
  const failed = seams.filter(seamFails).map((one) => t`head ${one.head} overlap ${pct(one.overlapPct)}, tightness ${pct(one.tightnessPct)}`);
  return { text: t`Failed ${when}${failed.length > 0 ? ` · ${failed.join(' · ')}` : ''}`, status: 'bad' };
}

/** The next look at a can from each head and the next teardown: "Look in 12 min · teardown in 3 h 12 min · 1 passed, 0 failed". */
export function scmSeamChecksText(canning: ScmCanningSnapshot | undefined, timeS: number): StateText {
  if (!canning) return NONE;
  const { nextVisualS, nextTeardownS, teardowns } = canning.seamer;
  const tally = t`${formatNumber(teardowns.passed)} passed, ${formatNumber(teardowns.failed)} failed`;
  const status = teardowns.failed > 0 ? 'warn' : 'ok';
  if (nextVisualS === null || nextTeardownS === null) return { text: t`When the line runs · ${tally}`, status: teardowns.failed > 0 ? 'warn' : 'idle' };
  const inS = (atS: number): string => formatDuration(Math.max(0, atS - timeS));
  return { text: t`Look in ${inS(nextVisualS)} · teardown in ${inS(nextTeardownS)} · ${tally}`, status };
}

/** The empty cans and the lids: "Cans 84 % · lids 62 %"; amber once one is down to its refill call, red once one has run out. */
export function scmSupplyText(canning: ScmCanningSnapshot | undefined): StateText {
  if (!canning) return NONE;
  const { cansPct, lidsPct } = canning.supply;
  const out = canning.stopReason === 'cans' || canning.stopReason === 'lids';
  const status = out ? 'bad' : Math.min(cansPct, lidsPct) <= fracToPct(SCM.supply.refillBelowFrac) ? 'warn' : 'ok';
  return { text: t`Cans ${pct(cansPct)} · lids ${pct(lidsPct)}`, status };
}

/* stage 22 */

/** The trays packed and the pallet being built: "1,234 trays packed · the open pallet at 54 of 96". */
export function scmTraysText(scm: ScmSnapshot | undefined): StateText {
  if (!scm) return NONE;
  const { traysMade, openTrays } = scm.store;
  return { text: t`${count(traysMade, msg('tray'))} packed · the open pallet at ${formatNumber(openTrays)} of ${formatNumber(SCM.store.traysPerPallet)}`, status: scm.canning.state === 'running' ? 'ok' : 'idle' };
}

/** How full the store is: "647 of 800 pallet places · 20 °C"; amber once it holds more than it has places for. */
export function scmPlacesText(scm: ScmSnapshot | undefined): StateText {
  if (!scm) return NONE;
  const { palletsHeld, palletsReleased, positions, tempC } = scm.store;
  const pallets = palletsHeld + palletsReleased;
  return { text: t`${formatNumber(pallets)} of ${formatNumber(positions)} pallet places · ${degC(tempC)}`, status: pallets > positions ? 'warn' : 'ok' };
}

/** The batch on hold that is read next, or undefined when none is on hold. */
export function nextScmRelease(scm: ScmSnapshot): (ScmStoreBatch & { releaseS: number }) | undefined {
  let next: (ScmStoreBatch & { releaseS: number }) | undefined;
  for (const batch of scm.store.batches) {
    const { state, releaseS } = batch;
    if (state === 'hold' && releaseS !== null && (next === undefined || releaseS < next.releaseS)) next = { ...batch, releaseS };
  }
  return next;
}

/** The next batch whose plates are read: "SCM-003-2 in 3 h 20 min · 13 batches on hold". */
export function scmReleaseText(scm: ScmSnapshot | undefined, timeS: number): StateText {
  if (!scm) return NONE;
  const next = nextScmRelease(scm);
  if (!next) return { text: tr('None on hold'), status: 'idle' };
  const held = scm.store.batches.filter((batch) => batch.state === 'hold').length;
  return { text: t`${next.code} in ${formatLongDuration(Math.max(0, next.releaseS - timeS))} · ${count(held, msg('batch'), msg('batches'))} on hold`, status: 'ok' };
}

/** The dock: "Truck 3 loading, 13 of 22 pallets · 2 shipped", "None at the dock · called at 22 released pallets · 2 shipped". */
export function scmTruckText(scm: ScmSnapshot | undefined, timeS: number): StateText {
  if (!scm) return NONE;
  const { truck, trucksShipped } = scm.store;
  const shipped = t`${formatNumber(trucksShipped)} shipped`;
  if (!truck) return { text: t`None at the dock · called at ${formatNumber(SCM.store.palletsPerTruck)} released pallets · ${shipped}`, status: 'idle' };
  if (truck.state === 'arriving') return { text: t`Truck ${truck.id} at the dock in ${formatDuration(Math.max(0, truck.untilS - timeS))} · ${shipped}`, status: 'ok' };
  return { text: t`Truck ${truck.id} loading, ${formatNumber(truck.pallets)} of ${formatNumber(truck.load)} pallets · ${shipped}`, status: 'ok' };
}

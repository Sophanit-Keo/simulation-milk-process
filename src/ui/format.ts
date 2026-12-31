import { dayToS, hToS, minToS, sToDay, sToH, sToMin, type FillerSnapshot, type Kpis, type ScmSnapshot, type StageValueInfo, type Status, type YogurtKpis } from '../contracts';
import { msg, t, tr } from '../i18n';

const pad2 = (n: number): string => String(n).padStart(2, '0');

// A fixed locale, so the bar reads "×10,000" (as the plan writes it) on every machine.
const wholeNumber = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** What the HUD shows for a value it can't show: missing, NaN or infinite. */
export const NO_VALUE = '—';

/**
 * Sim time as the top bar shows it, e.g. "day 1 · 06:00".
 * timeS 0 is day 1, 00:00. Minutes round down, like a wall clock.
 */
export function formatSimTime(timeS: number): string {
  if (!Number.isFinite(timeS)) return NO_VALUE;
  return t`day ${Math.floor(sToDay(Math.floor(timeS))) + 1} · ${formatClock(timeS)}`;
}

/** The time of day alone, e.g. "14:00". */
export function formatClock(timeS: number): string {
  if (!Number.isFinite(timeS)) return NO_VALUE;
  // Whole seconds first, so the day and hour splits below are exact.
  const wholeS = Math.floor(timeS);
  const ofDayS = wholeS - dayToS(Math.floor(sToDay(wholeS)));
  const hourH = Math.floor(sToH(ofDayS));
  return `${pad2(hourH)}:${pad2(Math.floor(sToMin(ofDayS - hToS(hourH))))}`;
}

/** A speed preset as the top bar shows it, e.g. "×10,000". */
export function formatSpeed(speed: number): string {
  return `×${wholeNumber.format(speed)}`;
}

// One formatter per number of decimals, made on first use: the HUD formats dozens of values 4 times a second.
const fixedFormats = new Map<number, Intl.NumberFormat>();

/**
 * A number with exactly `decimals` decimals and en-US thousands separators, e.g. "16,000" or "139.50".
 * Rounding never shows "-0": a reading of -0.02 °C with one decimal reads "0.0", not "-0.0".
 */
export function formatNumber(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return NO_VALUE;
  let format = fixedFormats.get(decimals);
  if (!format) {
    format = new Intl.NumberFormat('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    fixedFormats.set(decimals, format);
  }
  // signDisplay 'negative' would do this, but it is newer than the ES2022 lib the project targets.
  return format.format(value).replace(/^-(?=0(\.0+)?$)/, '');
}

/** A difference with its sign always shown, e.g. "+0.78" or "-0.40"; zero reads "0.00", with no sign. */
export function formatSigned(value: number, decimals = 0): string {
  const number = formatNumber(value, decimals);
  return number === NO_VALUE || number.startsWith('-') || /^0(\.0+)?$/.test(number) ? number : `+${number}`;
}

/**
 * A stretch of sim time as the panel shows what is left of a step, e.g. "45 s", "2 min 30 s", "25 min"
 * or "1 h 05 min". Rounds up to whole seconds, so a step with time left never reads "0 s". Seconds drop
 * out from 10 minutes on, where at high speed they would only flicker.
 */
export function formatDuration(durationS: number): string {
  if (!Number.isFinite(durationS) || durationS < 0) return NO_VALUE;
  const wholeS = Math.ceil(durationS);
  const hours = Math.floor(sToH(wholeS));
  const minutes = Math.floor(sToMin(wholeS - hToS(hours)));
  const seconds = wholeS - hToS(hours) - minToS(minutes);
  if (hours > 0) return t`${hours} h ${pad2(minutes)} min`;
  if (minutes >= 10) return t`${minutes} min`;
  if (minutes > 0) return t`${minutes} min ${pad2(seconds)} s`;
  return t`${seconds} s`;
}

/**
 * A stretch of sim time counted in days as well, for incubations and destruction dates: "6 d 23 h" from a
 * day on, "5 h 10 min" below it, as formatDuration below that. Rounds up, like formatDuration.
 */
export function formatLongDuration(durationS: number): string {
  if (!Number.isFinite(durationS) || durationS < 0) return NO_VALUE;
  const wholeH = Math.ceil(sToH(durationS));
  if (wholeH < 24) return formatDuration(durationS);
  const days = Math.floor(wholeH / 24);
  return t`${days} d ${pad2(wholeH - 24 * days)} h`;
}

/** The day of a sim time, as dates on the packs and pallet labels read: "day 190". */
export function formatDay(timeS: number): string {
  if (!Number.isFinite(timeS)) return NO_VALUE;
  return t`day ${Math.floor(sToDay(timeS)) + 1}`;
}

/** A number and its unit, separated by a space ("140.0 °C", "52 %"); a plain count has no unit. A sign such as °C is the same in Khmer. */
export function withUnit(number: string, unit: string): string {
  return unit && number !== NO_VALUE ? `${number} ${tr(unit)}` : number;
}

/** Keeps each number in a sentence on one line with its unit: "121 °C for 20 min" breaks only after "°C". In Khmer, with the word after it. */
export const glueUnits = (text: string): string =>
  text.replace(/(\d) (?=%|°C|[\u1780-\u17d2]|(?:µm|mm|m|km|kg|g|t|L|h|min|s|bar|rpm|Pa|RLU|days?|hours?|packs?|cups?|cans?)\b)/g, '$1\u00a0');

/**
 * A live stage value as the info panel shows it, from its stages.json entry: times `scale`
 * (e.g. 100 to show a fraction as %), rounded to `decimals`, then the unit. Missing reads "—".
 */
export function formatValue(value: number | undefined, info: Pick<StageValueInfo, 'unit' | 'decimals' | 'scale'>): string {
  if (value === undefined) return NO_VALUE;
  // A display scale written next to the value in stages.json: ×100 for a fraction in %, 1 ÷ 3,600 for seconds
  // in hours. JSON can't call units.ts, so tests/contracts/stages.test.ts pins each scale to its constant there.
  return withUnit(formatNumber(value * (info.scale ?? 1), info.decimals), info.unit);
}

/** The slots of the KPI strip (index.html, data-kpi), in strip order. */
export type KpiId = 'uht' | 'sterility' | 'tank' | 'packs' | 'oee' | 'hold' | 'stock' | 'trucks';

export const KPI_IDS: readonly KpiId[] = ['uht', 'sterility', 'tank', 'packs', 'oee', 'hold', 'stock', 'trucks'];

/**
 * One KPI as the strip shows it: text runs, the `small` ones (units and names) set smaller and
 * lighter, so the numbers fit a narrow card. Joined, the runs read as one line ("16,000 L/h").
 */
export type KpiText = readonly { text: string; small?: true }[];

/** A number and its unit as KPI runs; a count, or a value it can't show, has no unit run. */
function kpiNumber(number: string, unit = ''): KpiText {
  return unit && number !== NO_VALUE ? [{ text: number }, { text: ` ${tr(unit)}`, small: true }] : [{ text: number }];
}

/** The text of one KPI slot from the snapshot's KPIs (plan 06, KPIs on screen). */
export function formatKpi(id: KpiId, kpis: Kpis): KpiText {
  switch (id) {
    case 'uht':
      return kpiNumber(formatNumber(kpis.uhtFlowLph), 'L/h');
    case 'sterility':
      // Both numbers in one slot: F0 is the lethality in minutes, B* the spore kill (≥ 1 is sterile enough).
      return [
        { text: 'F0 ', small: true },
        { text: formatNumber(kpis.f0Min, 2) },
        { text: ' · B* ', small: true },
        { text: formatNumber(kpis.bStar, 2) },
      ];
    case 'tank':
      return kpiNumber(formatNumber(kpis.tankLevelPct), '%');
    case 'packs':
      return kpiNumber(formatNumber(kpis.packsPerH), '/h');
    case 'oee':
      return kpiNumber(formatNumber(kpis.oeePct), '%');
    case 'hold':
      return kpiNumber(formatNumber(kpis.batchesOnHold));
    case 'stock':
      return kpiNumber(formatNumber(kpis.palletsInStock));
    case 'trucks':
      return kpiNumber(formatNumber(kpis.trucksShipped));
  }
}

/**
 * The sterility card's status, from B* (D4): below 1 the milk is under-processed and the plant diverts.
 * Not from F0: with the ±0.3 °C display noise, F0 dips under its 5 min target at a safe 139.8 °C.
 * A B* of 0 means the model gives none (nothing in the holding tube), which is not a fault. A red
 * stage 4 (diverting) turns it red too: a set point under the limit diverts even in a step whose
 * noise lifts the shown reading, and with it B*, over 1.
 */
export function sterilityStatus(bStar: number, uhtStatus?: Status): Extract<Status, 'bad'> | null {
  if (uhtStatus === 'bad') return 'bad';
  return Number.isFinite(bStar) && bStar > 0 && bStar < 1 ? 'bad' : null;
}

/**
 * Each filler's OEE for the OEE card (index.html, data-kpi-fillers): "A 91 · B 90", in the % of the mean
 * above it, short enough for the card's narrowest column ("A 100 · B 100"); "—" with no fillers.
 */
export function fillerOeeText(fillers: readonly Pick<FillerSnapshot, 'name' | 'oeePct'>[] | undefined): string {
  if (!fillers || fillers.length === 0) return NO_VALUE;
  return fillers.map((filler) => `${filler.name} ${formatNumber(filler.oeePct)}`).join(' · ');
}

/** formatKpi as one line of text, e.g. "F0 5.17 · B* 1.19": what the slot's [data-kpi-value] reads. */
export function kpiText(id: KpiId, kpis: Kpis): string {
  return formatKpi(id, kpis)
    .map((run) => run.text)
    .join('');
}

/**
 * The strip's secondary values (index.html, data-kpi-sub): the plan 06 KPIs that have no card of
 * their own in the plan 08 wireframe, each a small line in the card it belongs with.
 */
export type KpiSubId = 'diverted' | 'trays' | 'pallets' | 'released' | 'blocked' | 'cover' | 'fill';

export const KPI_SUB_IDS: readonly KpiSubId[] = ['diverted', 'trays', 'pallets', 'released', 'blocked', 'cover', 'fill'];

/** A whole count and what it counts, singular for exactly 1: "1 tray", "1,234 trays". */
function count(value: number, one: string, many: string): string {
  const number = formatNumber(value);
  return `${number} ${tr(number === '1' ? one : many)}`;
}

/**
 * One secondary value as its line reads, e.g. "1.6 days of cover". Numbers follow the main values'
 * rules; a value it can't show reads "—" and keeps its words but not its unit ("— diverted").
 */
export function kpiSubText(id: KpiSubId, kpis: Kpis): string {
  switch (id) {
    case 'diverted':
      return t`${withUnit(formatNumber(kpis.divertedL), 'L')} diverted`;
    case 'trays':
      return t`${count(kpis.traysMade, msg('tray'), msg('trays'))} made`;
    case 'pallets':
      return t`${count(kpis.palletsMade, msg('pallet'), msg('pallets'))} made`;
    case 'released':
      return t`${formatNumber(kpis.batchesReleased)} released`;
    case 'blocked':
      return t`${formatNumber(kpis.batchesBlocked)} blocked`;
    case 'cover':
      return t`${formatNumber(kpis.daysOfCover, 1)} days of cover`;
    case 'fill':
      return t`order fill ${withUnit(formatNumber(kpis.orderFillPct), '%')}`;
  }
}

/**
 * The yogurt group of the KPI strip (phase 16, index.html's [data-line="yogurt"]): the yogurt line's KPIs
 * (contracts v8, snapshot.yogurt.kpis) in four cards, which the strip shows in place of the milk's eight while a
 * stage of the yogurt line is selected.
 */
export type YogurtKpiId = 'yogurtMix' | 'p8Cups' | 'coldRoom' | 'reefers';

export const YOGURT_KPI_IDS: readonly YogurtKpiId[] = ['yogurtMix', 'p8Cups', 'coldRoom', 'reefers'];

/** One yogurt KPI as the strip shows it, as formatKpi does the milk's. */
export function formatYogurtKpi(id: YogurtKpiId, kpis: YogurtKpis): KpiText {
  switch (id) {
    case 'yogurtMix':
      return kpiNumber(formatNumber(kpis.mixLph), 'L/h');
    case 'p8Cups':
      return kpiNumber(formatNumber(kpis.cupsPerH), '/h');
    case 'coldRoom':
      return kpiNumber(formatNumber(kpis.coldRoomPallets));
    case 'reefers':
      return kpiNumber(formatNumber(kpis.reefersShipped));
  }
}

/** The yogurt cards' secondary values. */
export type YogurtKpiSubId = 'yogurtDiverted' | 'cupsMade';

export const YOGURT_KPI_SUB_IDS: readonly YogurtKpiSubId[] = ['yogurtDiverted', 'cupsMade'];

export function yogurtKpiSubText(id: YogurtKpiSubId, kpis: YogurtKpis): string {
  switch (id) {
    case 'yogurtDiverted':
      return t`${withUnit(formatNumber(kpis.divertedL), 'L')} diverted`;
    case 'cupsMade':
      return t`${count(kpis.cupsMade, msg('cup'), msg('cups'))} made`;
  }
}

/**
 * The condensed milk line's group of the KPI strip (phase 32, index.html's [data-line="scm"]): five cards, in place of
 * the others' while a stage of that line is selected. They read the line's part of the snapshot (contracts v13), most of
 * them its kpis.
 */
export type ScmKpiId = 'scmMade' | 'sugarRatio' | 'crystals' | 'cans' | 'canStore';

export const SCM_KPI_IDS: readonly ScmKpiId[] = ['scmMade', 'sugarRatio', 'crystals', 'cans', 'canStore'];

/** One of the condensed milk line's KPIs as the strip shows it, as formatKpi does the milk's. */
export function formatScmKpi(id: ScmKpiId, { kpis }: ScmSnapshot): KpiText {
  switch (id) {
    case 'scmMade':
      return kpiNumber(formatNumber(kpis.scmKgPerH), 'kg/h');
    case 'sugarRatio':
      // 0 while the evaporator is cleaned: there is no milk in it to measure.
      return kpiNumber(kpis.sugarRatioPct > 0 ? formatNumber(kpis.sugarRatioPct, 1) : NO_VALUE, '%');
    case 'crystals':
      return kpiNumber(formatNumber(kpis.crystalUm, 1), 'µm');
    case 'cans':
      return kpiNumber(formatNumber(kpis.cansPerH), '/h');
    case 'canStore':
      return kpiNumber(formatNumber(kpis.palletsHeld));
  }
}

/** The condensed milk cards' secondary values: a line in each card. */
export type ScmKpiSubId = 'scmSugar' | 'scmSolids' | 'smoothMax' | 'cansMade' | 'canTrucks';

export const SCM_KPI_SUB_IDS: readonly ScmKpiSubId[] = ['scmSugar', 'scmSolids', 'smoothMax', 'cansMade', 'canTrucks'];

export function scmKpiSubText(id: ScmKpiSubId, { sugar, evaporator, cooling, kpis }: ScmSnapshot): string {
  switch (id) {
    case 'scmSugar':
      return t`with ${withUnit(formatNumber(sugar.sugarKgPerH), 'kg/h')} of sugar`;
    case 'scmSolids':
      return t`${withUnit(evaporator.solidsPct > 0 ? formatNumber(evaporator.solidsPct, 1) : NO_VALUE, '%')} total solids`;
    case 'smoothMax':
      return t`smooth under ${withUnit(formatNumber(cooling.smoothMaxUm), 'µm')}`;
    case 'cansMade':
      return t`${count(kpis.cansMade, msg('can'), msg('cans'))} made`;
    case 'canTrucks':
      return t`${count(kpis.trucksShipped, msg('truck'), msg('trucks'))} shipped`;
  }
}

/**
 * The status of a condensed milk card, or null for none: the sugar ratio's red while the evaporator holds its milk back
 * for it (D35), the crystals' amber while the tongue would feel those in the cans.
 */
export function scmKpiStatus(id: ScmKpiId, { evaporator, cooling, kpis }: ScmSnapshot): Extract<Status, 'warn' | 'bad'> | null {
  if (id === 'sugarRatio' && evaporator.mode === 'recirculating') return 'bad';
  return id === 'crystals' && kpis.crystalUm > cooling.smoothMaxUm ? 'warn' : null;
}

// The checks of the QA round (phase 33, D41): what the inspector looks at along the three lines, stage by stage in the
// order the milk takes, each with its live readings against their limits. The limits come from plant.json: the model's own
// where it keeps one (a divert limit, a checkweigher's), and the qa block's for the rest. Pure functions of the snapshot.
import {
  gs1CheckDigit,
  hToS,
  sToMin,
  ssccFor,
  type BatchSnapshot,
  type PlantConfig,
  type Snapshot,
  type StageId,
  type WalkSample,
  type YogurtSnapshot,
} from '../../contracts';
import { msg, t, tr } from '../../i18n';
import plantJson from '../../data/plant.json';
import { investigationText } from '../batchList';
import { coldChainOf, releaseText } from '../coldChainRows';
import { formatDay, formatDuration, formatLongDuration, formatNumber, formatSimTime, NO_VALUE, withUnit } from '../format';
import { uhtModeText } from '../liquidRows';
import { fillerText, lastPalletText, lastSsccText } from '../packsRows';
import { p8Of } from '../p8Rows';
import { sterileAirText } from '../panelRows';
import { leastOf, nextScmRelease, scmEvaporatorText, scmOf, scmTankText } from '../scmRows';
import { heatModeText, tankText } from '../yogurtRows';

const PLANT: PlantConfig = plantJson;
const { qa: QA, yogurt: Y, scm: SCM } = PLANT;

/** What a reading says of its limit: within it, out of it, or nothing yet, because the line stands or has made too little. */
export type Verdict = 'ok' | 'bad' | 'wait';

export interface CheckReading {
  label: string;
  value: string;
  /** Its limit in words, "at most 6 °C"; '' for a reading that has none. */
  limit: string;
  /** Null for a reading given for information. */
  verdict: Verdict | null;
}

export interface Check {
  id: string;
  stage: StageId;
  /** The machine to walk up to, by its id in the 3D view. */
  machine: string;
  /** This, `todo` and `why` in English: the walk shows them through tr(). The readings are in the viewer's language. */
  title: string;
  /** What the inspector does there. */
  todo: string;
  /** What the hand takes for it; null for a reading off an instrument, on the tablet. */
  sample: WalkSample | null;
  /** Why it matters, and what the limit rests on. */
  why: string;
  read(snapshot: Snapshot): CheckReading[];
  /** The batch whose samples the inspector may pass or fail here (the setQaResult command), or null for none now. */
  decides?(snapshot: Snapshot): BatchSnapshot | null;
}

/** A whole check: out of its limits if any reading is, within them if any reading could be judged, else not judged. */
export function verdictOf(readings: readonly CheckReading[]): Verdict {
  if (readings.some((reading) => reading.verdict === 'bad')) return 'bad';
  return readings.some((reading) => reading.verdict === 'ok') ? 'ok' : 'wait';
}

/* readings */

interface Scale {
  unit: string;
  decimals: number;
  /** The sign a gauge pressure is written with. */
  sign?: string;
}

interface Limits {
  min?: number;
  max?: number;
  /** A limit the value must stay under, or over, and not merely reach. */
  under?: number;
  over?: number;
}

const write = (value: number, { unit, decimals, sign = '' }: Scale): string => {
  const number = formatNumber(value, decimals);
  return withUnit(number === NO_VALUE ? number : `${sign}${number}`, unit);
};

/** A limit with no more decimals than it needs: "6 °C" beside a reading of "4.0 °C", but "120.5 g". */
function writeLimit(value: number, scale: Scale): string {
  const decimals = Number.isInteger(value) ? 0 : Math.min(scale.decimals, String(value).split('.')[1]?.length ?? 0);
  return write(value, { ...scale, decimals });
}

/** "at most 6 °C", "120.5–135 g", "under 10 RLU". */
export function limitText(limits: Limits, scale: Scale): string {
  const { min, max, under, over } = limits;
  if (min !== undefined && max !== undefined) return `${writeLimit(min, { ...scale, unit: '' })}–${writeLimit(max, scale)}`;
  if (min !== undefined) return t`at least ${writeLimit(min, scale)}`;
  if (max !== undefined) return t`at most ${writeLimit(max, scale)}`;
  if (under !== undefined) return t`under ${writeLimit(under, scale)}`;
  return over === undefined ? '' : t`over ${writeLimit(over, scale)}`;
}

/**
 * A measured value against its limits. It is judged as it is shown, so a reading never says "6.0 °C, at most 6 °C" and
 * fails; one that is missing cannot be judged.
 */
function measured(label: string, value: number | null | undefined, scale: Scale, limits: Limits): CheckReading {
  const limit = limitText(limits, scale);
  if (value === null || value === undefined || !Number.isFinite(value)) return { label, value: NO_VALUE, limit, verdict: 'wait' };
  const shown = Number(value.toFixed(scale.decimals));
  const { min = -Infinity, max = Infinity, under = Infinity, over = -Infinity } = limits;
  return { label, value: write(value, scale), limit, verdict: shown >= min && shown <= max && shown < under && shown > over ? 'ok' : 'bad' };
}

/** A reading for information. */
const told = (label: string, value: string): CheckReading => ({ label, value, limit: '', verdict: null });
/** A reading that cannot be judged now, and why. */
const waits = (label: string, value: string, limit = ''): CheckReading => ({ label, value, limit, verdict: 'wait' });
/** Something that is as it should be, or is not. */
const holds = (label: string, value: string, limit: string, ok: boolean): CheckReading => ({ label, value, limit, verdict: ok ? 'ok' : 'bad' });
/** The limit of what is counted or listed though there should be nothing to count. */
const shouldBeNone = (): string => tr('should be none');

const C0: Scale = { unit: '°C', decimals: 0 };
const C1: Scale = { unit: '°C', decimals: 1 };
const PCT0: Scale = { unit: '%', decimals: 0 };
const PCT1: Scale = { unit: '%', decimals: 1 };
const PCT2: Scale = { unit: '%', decimals: 2 };
const BAR1: Scale = { unit: 'bar', decimals: 1 };
const G1: Scale = { unit: 'g', decimals: 1 };
const S1: Scale = { unit: 's', decimals: 1 };
const PH: Scale = { unit: '', decimals: 2 };

const value = (snapshot: Snapshot, stage: StageId, key: string): number | undefined => snapshot.stages[stage]?.values[key];
const counted = (n: number, one: string, many = `${one}s`): string => `${formatNumber(n)} ${tr(n === 1 ? one : many)}`;

/** The average weight of a batch from its histogram: each bin's cups counted at the bin's middle. Null for none yet. */
export function meanFillG(histogram: { fromG: number; binG: number; counts: readonly number[] } | undefined): { meanG: number; cups: number } | null {
  if (!histogram) return null;
  let cups = 0;
  let sumG = 0;
  histogram.counts.forEach((n, i) => {
    cups += n;
    sumG += n * (histogram.fromG + (i + 0.5) * histogram.binG);
  });
  return cups > 0 ? { meanG: sumG / cups, cups } : null;
}

/** The average against the weight on the label; over too few it says how many there are. */
function averageWeight(fill: { meanG: number; cups: number } | null, declaredG: number, what: string): CheckReading {
  const label = tr('Average of the batch');
  if (!fill || fill.cups < QA.fillsJudgedFrom) return waits(label, t`${counted(fill?.cups ?? 0, what)} filled`, limitText({ min: declaredG }, G1));
  return measured(label, fill.meanG, G1, { min: declaredG });
}

/** The last one weighed. One out of the limits is no fault of the line's: the checkweigher throws it out, as it should. */
function lastWeight(label: string, weightG: number | null | undefined, { underBelowG, overAboveG }: { underBelowG: number; overAboveG: number }): CheckReading {
  const reading = measured(label, weightG, G1, { min: underBelowG, max: overAboveG });
  return reading.verdict === 'bad' ? { ...reading, value: t`${reading.value} · thrown out`, verdict: null } : reading;
}

/* the UHT line's parts */

/** Readings of milk on its way through the UHT plant. While none is, because the plant is cleaned or sterilized, what they show is the cleaning's. */
function ofMilkInUht(snapshot: Snapshot, readings: CheckReading[]): CheckReading[] {
  const { uhtMode } = snapshot.liquid;
  if (uhtMode === 'production' || uhtMode === 'divert') return readings;
  return [waits(tr('UHT plant'), uhtModeText(snapshot.liquid).text), ...readings.filter((one) => one.verdict !== null).map((one) => waits(one.label, NO_VALUE, one.limit))];
}

const batchesOf = (snapshot: Snapshot): readonly BatchSnapshot[] => snapshot.packs?.batches ?? [];
/** The batch whose incubation ends next. */
const nextBatch = (snapshot: Snapshot): BatchSnapshot | null =>
  batchesOf(snapshot)
    .filter((batch) => batch.status === 'hold')
    .reduce<BatchSnapshot | null>((first, batch) => (first === null || batch.releaseAtS < first.releaseAtS ? batch : first), null);

/** One filler's packs thrown out at the seal check, as a share of those it made. */
function sealRejects(snapshot: Snapshot, index: number, name: string): CheckReading[] {
  const filler = snapshot.packs?.fillers[index];
  const label = t`Filler ${name}, faulty seals`;
  const scale = PCT2;
  const limits = { max: 100 * QA.packRejectMaxFrac };
  if (!filler) return [waits(label, NO_VALUE, limitText(limits, scale))];
  const readings =
    filler.packsMade < QA.packsJudgedFrom
      ? [waits(label, t`${counted(filler.packsMade, msg('pack'))} made`, limitText(limits, scale))]
      : [measured(label, (100 * filler.packsRejected) / filler.packsMade, scale, limits)];
  if (filler.state !== 'running') readings.push(waits(t`Filler ${name}`, fillerText(filler).text));
  return readings;
}

/** The last pallet's label: its number, whether its check digit adds up, and whether the batch it names is known. */
function palletLabel(snapshot: Snapshot): CheckReading[] {
  const pallet = snapshot.packs?.packaging.lastPallet;
  const adds = tr('the other 17 digits give it');
  if (!snapshot.packs || !pallet) return [waits(tr('Newest pallet'), tr('None yet')), waits(tr('Check digit'), NO_VALUE, adds)];
  const sscc = ssccFor(pallet.batchId, pallet.palletNo);
  const known = batchesOf(snapshot).some((batch) => batch.id === pallet.batchId);
  return [
    told(tr('Number on the label'), lastSsccText(snapshot.packs).text),
    holds(tr('Check digit'), sscc.slice(-1), adds, gs1CheckDigit(sscc.slice(0, -1)) === Number(sscc.slice(-1))),
    holds(tr('It belongs to'), lastPalletText(snapshot.packs).text, tr('a batch the plant knows'), known),
  ];
}

/* the yogurt line's parts */

const yogurtOf = (snapshot: Snapshot): YogurtSnapshot | undefined => (snapshot as Partial<Snapshot>).yogurt;

const holdLimit = (): string => t`at least ${formatNumber(sToMin(Y.heat.minHoldS))} min`;

function yogurtHeat(snapshot: Snapshot): CheckReading[] {
  const yogurt = yogurtOf(snapshot);
  const mode = heatModeText(yogurt);
  const heat = yogurt?.heat;
  const outlet: Limits = { min: Y.heat.divertBelowC };
  const denatured: Limits = { min: Y.heat.denatTargetPct };
  if (!heat || heat.mode === 'cleaning' || heat.mode === 'idle') {
    return [waits(tr('The heat treatment'), mode.text), waits(tr('Leaving the holding cell'), NO_VALUE, limitText(outlet, C1)), waits(tr('Held for'), NO_VALUE, holdLimit())];
  }
  return [
    holds(tr('The heat treatment'), mode.text, tr('forward'), heat.mode === 'production'),
    measured(tr('Leaving the holding cell'), heat.outletC, C1, outlet),
    holds(tr('Held for'), formatDuration(heat.holdS), holdLimit(), heat.holdS >= Y.heat.minHoldS),
    measured(tr('Whey protein unfolded'), heat.denatPct, PCT0, denatured),
  ];
}

function fermentation(snapshot: Snapshot): CheckReading[] {
  const ferment = yogurtOf(snapshot)?.ferment;
  const readings = [measured(tr('Incubating at'), ferment?.tempC, C1, { min: QA.fermentMinC, max: QA.fermentMaxC })];
  const end: Limits = { min: QA.stirredPhMin, max: QA.stirredPhMax };
  ferment?.tanks.forEach((tank, i) => {
    const label = t`Tank ${i + 1}`;
    if (tank.held) readings.push(holds(label, t`pH ${formatNumber(tank.ph, 2)} · stopped falling, held`, tr('souring'), false));
    else if (tank.state === 'ready' || tank.state === 'emptying') readings.push({ ...measured(label, tank.ph, PH, end), value: `pH ${formatNumber(tank.ph, 2)}` });
    else readings.push(told(label, tankText(tank, snapshot.timeS).text));
  });
  return readings;
}

function yogurtCooling(snapshot: Snapshot): CheckReading[] {
  const buffer = yogurtOf(snapshot)?.buffer;
  const limits: Limits = { min: QA.yogurtCoolerMinC, max: QA.yogurtCoolerMaxC };
  const label = tr('Leaving the cooler');
  // Set yogurt goes to P8 warm and ferments in the cup; what counts is that it gets there before it sets.
  if (buffer && buffer.waitS !== null) {
    return [
      waits(label, tr('Set yogurt goes past it, warm'), limitText(limits, C1)),
      holds(tr('Waiting to be filled'), formatDuration(buffer.waitS), t`at most ${formatNumber(sToMin(Y.buffer.setMaxWaitS))} min`, buffer.waitS <= Y.buffer.setMaxWaitS),
    ];
  }
  return [measured(label, buffer?.coolerOutletC, C1, limits), told(tr('In the P8 buffer'), buffer ? write(buffer.tempC, C1) : NO_VALUE)];
}

function cupSeal(snapshot: Snapshot): CheckReading[] {
  const p8 = p8Of(snapshot);
  const { minTempC, maxTempC, minTimeS, maxTimeS, minBar, maxBar } = Y.p8.seal;
  const tests = p8?.sealTests;
  return [
    measured(tr('Sealing heads'), p8?.seal?.tempC, C0, { min: minTempC, max: maxTempC }),
    measured(tr('Pressed for'), p8?.seal?.timeS, S1, { min: minTimeS, max: maxTimeS }),
    measured(tr('Pressed with'), p8?.seal?.bar, BAR1, { min: minBar, max: maxBar }),
    told(tr('Leak tests of 5 cups'), tests ? t`${formatNumber(tests.passed)} passed, ${formatNumber(tests.failed)} failed` : NO_VALUE),
  ];
}

function cleanRoom(snapshot: Snapshot): CheckReading[] {
  const p8 = p8Of(snapshot);
  const sip = p8?.sip;
  const steam = t`${formatNumber(Y.p8.sip.tempC)} °C for ${formatNumber(sToMin(Y.p8.sip.holdS))} min`;
  return [
    measured(tr('Cabin over the hall'), p8?.hepaPa, { unit: 'Pa', decimals: 1, sign: '+' }, { min: Y.p8.hepa.minPa }),
    sip ? holds(tr('Last sterilizing'), `${sip.ok ? tr('Passed') : tr('Failed')}${sip.lastS === null ? '' : ` ${formatSimTime(sip.lastS)}`}`, steam, sip.ok) : waits(tr('Last sterilizing'), NO_VALUE, steam),
    measured(tr('ATP swab'), p8?.atpRlu, { unit: 'RLU', decimals: 1 }, { under: Y.p8.atpMaxRlu }),
  ];
}

function coldRoom(snapshot: Snapshot): CheckReading[] {
  const chain = coldChainOf(snapshot);
  const held = chain?.coldRoom.excursion?.palletsHeld ?? 0;
  return [
    measured(tr('Air in the room'), chain?.coldRoom.tempC, C1, { min: Y.coldChain.roomMinC, max: Y.coldChain.roomMaxC }),
    chain ? holds(tr('Held after a warm spell'), held > 0 ? counted(held, msg('pallet')) : tr('None'), shouldBeNone(), held === 0) : waits(tr('Held after a warm spell'), NO_VALUE, shouldBeNone()),
    told(tr('Next release'), releaseText(chain, snapshot.timeS).text),
  ];
}

/* the condensed milk line's parts */

function sugarRatio(snapshot: Snapshot): CheckReading[] {
  const evaporator = scmOf(snapshot)?.evaporator;
  const limits: Limits = { min: SCM.recipe.sugarRatioMinPct, max: SCM.recipe.sugarRatioMaxPct };
  const label = tr('Sugar in the milk\'s water');
  const solids = told(tr('Total solids'), evaporator && evaporator.solidsPct > 0 ? write(evaporator.solidsPct, PCT1) : NO_VALUE);
  if (!evaporator || evaporator.mode === 'cleaning' || evaporator.mode === 'starting' || evaporator.mode === 'standby') {
    return [waits(tr('The evaporator'), scmEvaporatorText(scmOf(snapshot)).text), waits(label, NO_VALUE, limitText(limits, PCT1)), solids];
  }
  return [measured(label, evaporator.sugarRatioPct, PCT1, limits), solids, told(tr('The evaporator'), scmEvaporatorText(scmOf(snapshot)).text)];
}

function seeding(snapshot: Snapshot): CheckReading[] {
  const cooling = scmOf(snapshot)?.cooling;
  const outlet: Limits = { min: QA.seedMinC, max: QA.seedMaxC };
  const flows = (cooling?.flowKgPerH ?? 0) > 0;
  return [
    flows ? measured(tr('Leaving the flash cooler'), cooling?.outletC, C1, outlet) : waits(tr('Leaving the flash cooler'), tr('No milk comes'), limitText(outlet, C1)),
    measured(tr('Crystals from this seed'), cooling?.crystalUm, { unit: 'µm', decimals: 1 }, { max: SCM.cooling.smoothMaxUm }),
    told(tr('Fine lactose added'), cooling ? write(cooling.seedPct, PCT2) : NO_VALUE),
  ];
}

function crystals(snapshot: Snapshot): CheckReading[] {
  const scm = scmOf(snapshot);
  const limits: Limits = { max: SCM.cooling.smoothMaxUm };
  if (!scm) return [waits(tr('Crystals'), NO_VALUE, limitText(limits, { unit: 'µm', decimals: 1 }))];
  return scm.tanks.flatMap((tank, i) => {
    const label = t`Tank ${i + 1}`;
    if (tank.state === 'empty' || tank.state === 'cleaning' || !(tank.levelKg > 0)) return [told(label, scmTankText(tank, snapshot.timeS).text)];
    const readings = [measured(label, tank.crystalUm, { unit: 'µm', decimals: 1 }, limits)];
    if (tank.state === 'emptying') readings.push(measured(t`Tank ${i + 1}, settled before the cans`, tank.crystallizedPct, PCT0, { min: 100 * SCM.tanks.readyFrac }));
    return readings;
  });
}

function canWeight(snapshot: Snapshot): CheckReading[] {
  const canning = scmOf(snapshot)?.canning;
  const cans = canning?.fillHistogram.counts.reduce((sum, n) => sum + n, 0) ?? 0;
  const meanG = canning?.filler.meanFillG ?? null;
  return [lastWeight(tr('Last can'), canning?.filler.lastFillG, SCM.filler.fill), averageWeight(meanG === null ? null : { meanG, cups: cans }, SCM.filler.nominalG, msg('can')), told(tr('Weighed in this batch'), counted(cans, msg('can')))];
}

function canSeam(snapshot: Snapshot): CheckReading[] {
  const seamer = scmOf(snapshot)?.canning.seamer;
  const { minOverlapPct, minTightnessPct } = SCM.seamer.seam;
  const opened = seamer && seamer.seams.length > 0;
  return [
    measured(t`Hooks overlap, least of ${SCM.seamer.heads}`, opened ? leastOf(seamer.seams, 'overlapPct') : null, PCT0, { min: minOverlapPct }),
    measured(t`Hook without wrinkles, least of ${SCM.seamer.heads}`, opened ? leastOf(seamer.seams, 'tightnessPct') : null, PCT0, { min: minTightnessPct }),
    told(tr('Cans cut open'), opened ? formatSimTime(seamer.lastTeardownS) : tr('None yet')),
  ];
}

function canRelease(snapshot: Snapshot): CheckReading[] {
  const scm = scmOf(snapshot);
  const store = scm?.store;
  const next = scm && nextScmRelease(scm);
  const early = store?.batches.filter((batch) => batch.state === 'released' && batch.releaseS !== null && batch.releaseS > snapshot.timeS) ?? [];
  return [
    told(tr('Plates read next'), next ? t`${next.code} · in ${formatLongDuration(Math.max(0, next.releaseS - snapshot.timeS))}` : tr('None on hold')),
    store
      ? holds(tr('Let go too soon'), early.length > 0 ? early.map((batch) => batch.code).join(', ') : tr('None'), t`${formatNumber(SCM.store.holdDays)} days on hold`, early.length === 0)
      : waits(tr('Let go too soon'), NO_VALUE, t`${formatNumber(SCM.store.holdDays)} days on hold`),
    measured(tr('Air in the store'), store?.tempC, C1, { min: QA.canStoreMinC, max: QA.canStoreMaxC }),
  ];
}

/* the round */

/** Every check, in the order of the round: down the UHT line, the yogurt line and the condensed milk line. */
export const CHECKS: readonly Check[] = [
  {
    id: 'raw-milk',
    stage: 1,
    machine: 'silo-b',
    title: msg('Raw milk'),
    todo: msg('Take a sample at the silo and read its temperature.'),
    sample: 'bottle',
    why: msg('Raw milk is full of life, and warmth lets it grow. EU law has a dairy cool it to 6 °C or less as it comes in, and keep it there until it is processed.'),
    read: (snapshot) => [
      measured(tr('Milk in the silo'), value(snapshot, 1, 'siloTempC'), C1, { max: QA.rawMilkMaxC }),
      told(tr('Fat as it comes'), write(value(snapshot, 1, 'rawMilkFatPct') ?? Number.NaN, PCT2)),
    ],
  },
  {
    id: 'product-fat',
    stage: 1,
    machine: 'mixing-tank',
    title: msg('Fat in the milk'),
    todo: msg('Take a sample from the mixing tank and measure its fat.'),
    sample: 'bottle',
    why: msg('The separator takes the cream off and the skid puts just enough of it back. Standardized whole milk must hold at least 3.5% fat in the EU, and every gram over it is cream given away.'),
    read: (snapshot) => [measured(tr('Fat'), value(snapshot, 1, 'productFatPct'), PCT2, { min: QA.wholeMilkMinFatPct })],
  },
  {
    id: 'preheat',
    stage: 2,
    machine: 'plate-heat-exchanger',
    title: msg('Preheating'),
    todo: msg('Read the thermometer where the milk leaves the plates.'),
    sample: null,
    why: msg('The milk must reach the steam at about 80 °C: cooler, the steam has more to do, and more water has to boil off again after it. More than half of that heat comes back from the plant\'s own hot streams.'),
    read: (snapshot) => {
      const { preheatTempC } = PLANT.preheating;
      return ofMilkInUht(snapshot, [
        measured(tr('Leaving the plates'), value(snapshot, 2, 'preheatTempC'), C1, { min: preheatTempC - QA.preheatTolC, max: preheatTempC + QA.preheatTolC }),
        told(tr('Heat won back'), write(value(snapshot, 2, 'regenerationPct') ?? Number.NaN, PCT0)),
      ]);
    },
  },
  {
    id: 'globules',
    stage: 3,
    machine: 'homogenizer',
    title: msg('Fat globules'),
    todo: msg('Take a sample after the homogenizer and measure its fat globules under the microscope.'),
    sample: 'bottle',
    why: msg('Fat floats. Pressed through a narrow gap, its globules break from 3.5 µm to under 1 µm, too small to rise, so no cream layer forms in a pack that stands for months.'),
    read: (snapshot) =>
      ofMilkInUht(snapshot, [
        measured(tr('Mean size'), value(snapshot, 3, 'globuleUm'), { unit: 'µm', decimals: 2 }, { max: PLANT.homogenizer.creamingOkUm }),
        told(tr('Pressure'), write(value(snapshot, 3, 'stage1Bar') ?? Number.NaN, { unit: 'bar', decimals: 0 })),
        told(tr('Risk of a cream layer'), write(value(snapshot, 3, 'creamingRiskPct') ?? Number.NaN, PCT0)),
      ]),
  },
  {
    id: 'uht',
    stage: 4,
    machine: 'holding-tube',
    title: msg('UHT treatment'),
    todo: msg('Read the temperature at the end of the holding tube and the sterility it gives.'),
    sample: null,
    why: msg('140 °C for 4 seconds kills the germs and their spores. B* counts how well: at 1 or more the milk can stand on a shelf for months. Below the limit the valve sends it to the reject tank by itself.'),
    read: (snapshot) => {
      const { uhtMode } = snapshot.liquid;
      const limitC = value(snapshot, 4, 'divertLimitC');
      const readings = ofMilkInUht(snapshot, [
        measured(tr('End of the holding tube'), value(snapshot, 4, 'tempC'), C1, { min: limitC === undefined ? undefined : Number(limitC.toFixed(1)) }),
        measured(tr('Sterility, B*'), value(snapshot, 4, 'bStar'), { unit: '', decimals: 2 }, { min: 1 }),
        told(tr('Held for'), write(value(snapshot, 4, 'holdS') ?? Number.NaN, S1)),
      ]);
      // While milk runs through it the valve's side is a reading of its own; else the first one says what the plant does.
      return uhtMode === 'production' || uhtMode === 'divert' ? [holds(tr('UHT plant'), uhtModeText(snapshot.liquid).text, tr('production'), uhtMode === 'production'), ...readings] : readings;
    },
  },
  {
    id: 'cooler',
    stage: 5,
    machine: 'tubular-cooler',
    title: msg('Cooling before the tank'),
    todo: msg('Read the thermometer where the milk leaves the cooler.'),
    sample: null,
    why: msg('The flash vessel boils off the water the steam brought in, and the cooler takes the milk down to about 20 °C. Kept warm in the tank, it would go on cooking and turn brown.'),
    read: (snapshot) =>
      ofMilkInUht(snapshot, [
        measured(tr('Leaving the cooler'), value(snapshot, 5, 'coolerTempC'), C1, { max: QA.coolerMaxC }),
        told(tr('Leaving the flash vessel'), write(value(snapshot, 5, 'flashTempC') ?? Number.NaN, C1)),
      ]),
  },
  {
    id: 'sterile-air',
    stage: 6,
    machine: 'aseptic-tank',
    title: msg('Sterile air on the tank'),
    todo: msg('Read the pressure over the milk and check the air filter.'),
    sample: null,
    why: msg('Sterile milk has nothing left to defend it. Filtered air presses on it at 2 to 3 bar, so that a leak blows out and never sucks the hall\'s air in. A failed filter puts the batches under investigation.'),
    read: (snapshot) => {
      const filter = sterileAirText(snapshot);
      return [
        measured(tr('Air over the milk'), snapshot.liquid.headspaceBar, BAR1, { min: PLANT.asepticTank.headspaceMinBar, max: PLANT.asepticTank.maxHeadspaceBar }),
        holds(tr('Air filter'), filter.text, tr('intact'), filter.status === 'ok'),
        told(tr('Milk in the tank'), write(value(snapshot, 6, 'levelPct') ?? Number.NaN, PCT0)),
      ];
    },
  },
  {
    id: 'pack-seal',
    stage: 7,
    machine: 'filler-a',
    title: msg('Pack seals'),
    todo: msg('Take a pack off the line, tear its seals open and look for a gap.'),
    sample: 'pack',
    why: msg('One channel as thin as a hair lets germs into a pack that must keep for months. A few faulty seals are thrown out all day; more than 1 pack in 200 means that the sealing jaws need setting.'),
    read: (snapshot) => [...sealRejects(snapshot, 0, 'A'), ...sealRejects(snapshot, 1, 'B')],
  },
  {
    id: 'pallet-label',
    stage: 8,
    machine: 'stretch-wrapper',
    title: msg('Pallet label'),
    todo: msg('Scan the newest pallet\'s label and check its number.'),
    sample: null,
    why: msg('If a batch must be stopped, every pallet of it must be found. So each carries a number of its own: the company, the batch and the pallet, and a last digit that catches a misread.'),
    read: palletLabel,
  },
  {
    id: 'quarantine',
    stage: 9,
    machine: 'quarantine',
    title: msg('Batches on hold'),
    todo: msg('Walk along the blocks: does each batch stay its days, and is one under investigation?'),
    sample: null,
    why: msg('Nobody can see that milk is sterile. So every batch waits 7 days for its samples, and none leaves before. What was filled while something went wrong stands here under investigation.'),
    read: (snapshot) => {
      const next = nextBatch(snapshot);
      const batches = batchesOf(snapshot);
      const flagged = batches.filter((batch) => batch.flags.length > 0 && batch.status !== 'released');
      const holdS = PLANT.quality.incubationDays * hToS(24);
      const early = batches.filter((batch) => batch.status === 'hold' && batch.releaseAtS - batch.endS < holdS);
      const limit = t`${formatNumber(PLANT.quality.incubationDays)} days on hold`;
      return [
        next
          ? holds(tr('Next to go'), t`Batch ${next.id} · in ${formatLongDuration(next.releaseAtS - snapshot.timeS)}`, limit, early.length === 0)
          : waits(tr('Next to go'), tr('None on hold'), limit),
        holds(tr('Under investigation'), flagged.length > 0 ? flagged.map((batch) => t`Batch ${batch.id}: ${investigationText(batch)}`).join(' · ') : tr('None'), shouldBeNone(), flagged.length === 0),
        told(tr('Waiting here'), counted(batches.filter((batch) => batch.status === 'hold').length, msg('batch'), msg('batches'))),
      ];
    },
  },
  {
    id: 'lab',
    stage: 9,
    machine: 'qa-lab',
    title: msg('Incubated samples'),
    todo: msg('Take the next batch\'s packs out of the incubator: is one swollen, sour or curdled?'),
    sample: 'pack',
    why: msg('Packs from all through each shift stand at 55 °C, where a spore that lived grows within days. One spoiled pack blocks its whole batch. The last word is yours: pass the batch or fail it.'),
    read: (snapshot) => {
      const next = nextBatch(snapshot);
      const blocked = batchesOf(snapshot).filter((batch) => batch.status === 'blocked');
      const result = tr('none spoiled');
      return [
        told(tr('Next to be read'), next ? t`Batch ${next.id} · ${counted(next.samples, msg('pack'))} at ${write(PLANT.quality.incubationTempC, C0)}` : tr('None on hold')),
        !next || next.qaResult === 'pending'
          ? waits(tr('Its packs'), next ? t`${formatLongDuration(next.releaseAtS - snapshot.timeS)} more to stand` : NO_VALUE, result)
          : holds(tr('Its packs'), next.qaResult === 'pass' ? tr('Passed by you') : tr('Failed'), result, next.qaResult === 'pass'),
        holds(tr('Blocked for a spoiled pack'), blocked.length > 0 ? blocked.map((batch) => t`Batch ${batch.id}`).join(', ') : tr('None'), shouldBeNone(), blocked.length === 0),
      ];
    },
    decides: (snapshot) => {
      const next = nextBatch(snapshot);
      return next?.qaResult === 'pending' ? next : null;
    },
  },
  {
    id: 'fefo',
    stage: 10,
    machine: 'racks',
    title: msg('First expired, first out'),
    todo: msg('Scan the pallet to be picked next and compare its date with the rest of the stock.'),
    sample: null,
    why: msg('The pallet that expires first leaves first. So no pack grows old at the back of a rack, and the shops get as many days as there are.'),
    read: (snapshot) => {
      const [first, ...rest] = snapshot.packs?.warehouse.stock ?? [];
      const limit = tr('no older date in the racks');
      if (!first) return [waits(tr('Next pick'), tr('No released stock'), limit)];
      return [
        holds(tr('Next pick'), t`Batch ${first.batchId} · best before ${formatDay(first.bestBeforeS)}`, limit, rest.every((batch) => batch.bestBeforeS >= first.bestBeforeS)),
        told(tr('Pallets in the racks'), formatNumber(snapshot.packs.warehouse.palletsInStock)),
      ];
    },
  },
  {
    id: 'yogurt-mix',
    stage: 11,
    machine: 'yogurt-mix-tank',
    title: msg('Yogurt mix'),
    todo: msg('Take a sample of the mix and measure its fat and its solids-not-fat.'),
    sample: 'bottle',
    why: msg('Protein makes the gel. Skim-milk powder lifts the milk\'s solids-not-fat from 8.7 to 11%, for a yogurt that sets firm and does not weep whey.'),
    read: (snapshot) => {
      const mix = yogurtOf(snapshot)?.mix;
      const around = (recipe: number): Limits => ({ min: Number((recipe - QA.yogurtMixTolPct).toFixed(2)), max: Number((recipe + QA.yogurtMixTolPct).toFixed(2)) });
      return [measured(tr('Fat'), mix?.fatPct, PCT1, around(Y.mix.fatPct)), measured(tr('Solids-not-fat'), mix?.snfPct, PCT1, around(Y.mix.snfPct))];
    },
  },
  {
    id: 'yogurt-heat',
    stage: 12,
    machine: 'holding-cell',
    title: msg('Yogurt heat treatment'),
    todo: msg('Read the thermometer and the hold at the end of the holding cell.'),
    sample: null,
    why: msg('The heat does two jobs: it clears the mix of germs that would compete with the culture, and it unfolds the whey protein, which then holds the water in the gel. Too cool or too short, the mix goes back.'),
    read: yogurtHeat,
  },
  {
    id: 'ferment',
    stage: 13,
    machine: 'ferment-tank-2',
    title: msg('Souring'),
    todo: msg('Take a sample from each tank and measure its pH.'),
    sample: 'bottle',
    why: msg('Two bacteria turn milk sugar into lactic acid, best at 43 °C, and near pH 4.6 the milk sets. A pH that stops falling often means that a virus has got at the culture: that tank never becomes yogurt.'),
    read: fermentation,
  },
  {
    id: 'yogurt-cooler',
    stage: 14,
    machine: 'yogurt-cooler',
    title: msg('Cooling the yogurt'),
    todo: msg('Read the thermometer where the yogurt leaves the cooler.'),
    sample: null,
    why: msg('At 15 to 20 °C the bacteria slow right down, so the yogurt keeps its taste, and it is still soft enough to fill. Set yogurt goes past the cooler: it must reach its cup before it sets.'),
    read: yogurtCooling,
  },
  {
    id: 'cup-weight',
    stage: 15,
    machine: 'p8-checkweigher',
    title: msg('Cup weight'),
    todo: msg('Weigh the last cup, and read the batch\'s average off the checkweigher.'),
    sample: 'cup',
    why: msg('The lid says 125 g. By the EU\'s average rule one cup may be a little light, but the batch\'s average may not. So the filler aims at 127 g, and the checkweigher throws out every cup under 120.5 g.'),
    read: (snapshot) => {
      const p8 = p8Of(snapshot);
      const fill = meanFillG(p8?.fillHistogram);
      return [lastWeight(tr('Last cup'), p8?.lastFillG, Y.p8.fill), averageWeight(fill, Y.p8.cupG, msg('cup')), told(tr('Weighed in this batch'), counted(fill?.cups ?? 0, msg('cup')))];
    },
  },
  {
    id: 'cup-seal',
    stage: 15,
    machine: 'p8-qa-bench',
    title: msg('Cup seals'),
    todo: msg('Squeeze a cup under dyed water, and read the sealing heads.'),
    sample: 'cup',
    why: msg('Heat, time and pressure weld the foil to the rim. Cooler than 180 °C it may peel off by itself. Every 2 hours 5 cups are tested, and a leak holds every cup made since the last good test.'),
    read: cupSeal,
  },
  {
    id: 'clean-room',
    stage: 15,
    machine: 'p8-air-unit',
    title: msg('Clean air round the cups'),
    todo: msg('Read the cabin\'s pressure and take a swab from the filler.'),
    sample: null,
    why: msg('Yeasts and moulds ride on the hall\'s air. Filtered air keeps the cabin 15 Pa or more over it, so that air flows out and never in. Before each run steam sterilizes the filler, and a swab shows that it is clean.'),
    read: cleanRoom,
  },
  {
    id: 'cold-room',
    stage: 16,
    machine: 'cold-room',
    title: msg('Cold room'),
    todo: msg('Measure the air in the room and take a cup from a pallet.'),
    sample: 'cup',
    why: msg('Yogurt is alive. At 2 to 4 °C its bacteria rest and the gel grows firm, and after 24 hours it may leave. Two hours over 6 °C put every pallet in the room on hold.'),
    read: coldRoom,
  },
  {
    id: 'scm-syrup',
    stage: 17,
    machine: 'scm-syrup-tank',
    title: msg('Sugar syrup'),
    todo: msg('Take a sample of the syrup and read its temperature.'),
    sample: 'bottle',
    why: msg('Sugar brings yeasts of its own, the few that can live on syrup, and later they would swell the can. The syrup is held hot to kill them before it joins the milk.'),
    read: (snapshot) => {
      const sugar = scmOf(snapshot)?.sugar;
      return [measured(tr('Syrup in the tank'), sugar?.syrupC, C1, { min: QA.syrupMinC }), told(tr('Sugar in it'), sugar ? write(sugar.syrupPct, PCT0) : NO_VALUE)];
    },
  },
  {
    id: 'sugar-ratio',
    stage: 18,
    machine: 'scm-density-meter',
    title: msg('Sugar ratio'),
    todo: msg('Take a sample after the evaporator and read the density meter.'),
    sample: 'bottle',
    why: msg('Nothing sterilizes this milk in its can: its sugar keeps it. Of the sugar and the water together, at least 62.5% must be sugar, or germs can grow; over 64.5% the sugar itself turns to crystals.'),
    read: sugarRatio,
  },
  {
    id: 'seeding',
    stage: 19,
    machine: 'scm-flash-cooler',
    title: msg('Seeding'),
    todo: msg('Read the thermometer after the flash cooler and the dose of fine lactose.'),
    sample: null,
    why: msg('Cooled at once, the milk holds more lactose than it can keep dissolved. Each grain of the seed grows into one crystal: the more grains, the smaller every crystal stays.'),
    read: seeding,
  },
  {
    id: 'crystals',
    stage: 20,
    machine: 'scm-tank-1',
    title: msg('Lactose crystals'),
    todo: msg('Take a drop from each tank and measure its crystals under the microscope.'),
    sample: 'bottle',
    why: msg('The tongue feels a crystal over 10 µm as a grain of sand. Before a tank feeds the cans, 95% of its lactose must have settled, or the rest would do so in the can.'),
    read: crystals,
  },
  {
    id: 'can-weight',
    stage: 21,
    machine: 'scm-checkweigher',
    title: msg('Can weight'),
    todo: msg('Weigh the last can, and read the batch\'s average off the checkweigher.'),
    sample: 'can',
    why: msg('The label says 397 g, and the average of a batch may not be under it. A can filled full also leaves little air at the top, and without air no mould grows on the milk.'),
    read: canWeight,
  },
  {
    id: 'can-seam',
    stage: 21,
    machine: 'scm-seam-bench',
    title: msg('Can seams'),
    todo: msg('Cut open a can from each seaming head and measure its hooks.'),
    sample: 'can',
    why: msg('The Angelus seamer folds the lid and the can into each other. Where their hooks overlap too little or are wrinkled, the can leaks. So every 4 hours a can from each head is cut open.'),
    read: canSeam,
  },
  {
    id: 'can-hold',
    stage: 22,
    machine: 'scm-release-bench',
    title: msg('Release of the cans'),
    todo: msg('Look at the plates of the next batch: does a yeast or a mould grow on one?'),
    sample: 'can',
    why: msg('Nothing is heated once it is in its can, so a yeast that got in would live. A little milk of each batch stands on plates for 5 days, and until they are read the batch stays here.'),
    read: canRelease,
  },
];

export const checkOf = (id: string): Check | undefined => CHECKS.find((check) => check.id === id);
/** The checks of a stage, in the round's order. */
export const checksOfStage = (stage: StageId): readonly Check[] => CHECKS.filter((check) => check.stage === stage);
/** The check made at a machine, if there is one. */
export const checkAt = (machine: string): Check | undefined => CHECKS.find((check) => check.machine === machine);

// Stage 21 (phase 32, D36): the canning line. The Elmar rotary piston filler fills a can under each of its pistons a turn;
// the coupled Angelus seamer closes them, a can under each of its seaming heads a turn. After the seamer a checkweigher
// throws out what is too light or too heavy, and the coder's batch code is on every lid.
//
// Its interlocks: it waits while no tank is ready, stops when the empty cans or the lids run out, and cleans once a day.
// Every half hour a can from each seaming head is looked at; every 4 h of running, and at each start, six are cut open and
// their seams measured. A teardown that fails stops the line, holds every can made since the last one that passed, and
// runs again once the seaming rolls are set.
//
// The turns run inside the line's step, as many as fall in it, and every draw is from the SCM line's own stream (D34).
import {
  dayToS,
  gToKg,
  hToS,
  SECONDS_PER_DAY,
  type PlantConfig,
  type ScmCanBatch,
  type ScmCanningSnapshot,
  type ScmCanningState,
  type ScmSeam,
  type ScmStopReason,
} from '../../contracts';
import { formatDayTime, type LogTag, type LogWriter } from '../log';
import { createNormal, type Rng } from '../rng';
import { shiftCode, shiftStartS } from '../shifts';
import { densityKgPerL, machineRpm, seamOverlapPct, seamThicknessMm, strokeMm } from './formulas';
import type { ScmProcess } from './process';

/** Times this close count as the same. */
const EPS = 1e-9;
/** A turn starts only with milk for every piston at 4 σ over the target, so its fills always fit (as P8's cycles, D28). */
const START_SIGMAS = 4;
/** The fill weights' histogram: 1 g bins from 382 g, the checkweigher's limits inside its ends. */
export const CAN_HISTOGRAM = { fromG: 382, binG: 1, bins: 32 } as const;
/** A cylinder that drew air leaves its can short by a share between these (D36). */
const LIGHT_CAN_SHORT = { min: 0.05, max: 0.2 } as const;

/** The seaming rolls' setting, which every seam scatters about; tests and faults replace plant.json's. */
export interface SeamSetting {
  heightMm: number;
  bodyHookMm: number;
  coverHookMm: number;
  tightnessPct: number;
}

export interface ScmCanningConditions {
  /** What seaming head `head` (from 1) is set to. */
  seam(timeS: number, head: number): SeamSetting;
}

/** What the canning line counted since the plant opened. Every can filled is made, thrown out or cut open. */
export interface ScmCanningTotals {
  turns: number;
  cansFilled: number;
  cansMade: number;
  rejects: { underFill: number; overFill: number; seamHold: number };
  cansTaken: number;
  drawnKg: number;
  runS: number;
  starvedS: number;
  cleaningS: number;
  stoppedS: Record<ScmStopReason, number>;
  refills: { cans: number; lids: number };
  visualChecks: number;
  teardowns: { passed: number; failed: number };
}

/** What the line hands to the store, in order: cans made, and cans a failed teardown holds. */
export type ScmCanEvent = { kind: 'made' | 'held'; batch: string; shiftStartS: number; cans: number };

export interface ScmCanningStep {
  dtS: number;
  timeS: number;
  rateCansPerH: number;
  tanks: Pick<ScmProcess, 'availableKg' | 'draw' | 'feed'>;
  log: LogWriter;
}

export interface ScmCanning {
  step(input: ScmCanningStep): void;
  /** What the line made and held since the last call, in order, which it then forgets. */
  drain(): ScmCanEvent[];
  view(timeS: number, rateCansPerH: number, feed: { solidsPct: number }): ScmCanningSnapshot;
  totals(): Readonly<ScmCanningTotals>;
}

export function createScmCanning(config: PlantConfig, openS: number, rng: Rng, conditions: Partial<ScmCanningConditions> = {}): ScmCanning {
  const { scm: plant } = config;
  const { filler, seamer, supply: supplies, canningClean } = plant;
  const { pistons } = filler;
  const { targetG, sigmaG, underBelowG, overAboveG } = filler.fill;
  const lightTurnFrac = pistons * filler.lightCanFrac;
  const { seam } = seamer;
  const { batchS, firstShiftStartS } = config.quality;
  const tag: LogTag = { topic: 'scm', line: 'scm' };
  const normal = createNormal(rng);
  const setting = conditions.seam ?? ((): SeamSetting => seam);
  const turnNeedKg = pistons * gToKg(targetG + START_SIGMAS * sigmaG);

  const totals: ScmCanningTotals = {
    turns: 0,
    cansFilled: 0,
    cansMade: 0,
    rejects: { underFill: 0, overFill: 0, seamHold: 0 },
    cansTaken: 0,
    drawnKg: 0,
    runS: 0,
    starvedS: 0,
    cleaningS: 0,
    stoppedS: { cans: 0, lids: 0, seam: 0 },
    refills: { cans: 0, lids: 0 },
    visualChecks: 0,
    teardowns: { passed: 0, failed: 0 },
  };
  let state: ScmCanningState = 'running';
  let stopReason: ScmStopReason | null = null;
  let cleanLeftS = 0;
  let repairLeftS = 0;
  let turnClockS = 0;
  const supply = {
    cans: { level: supplies.cans, capacity: supplies.cans, refillAtS: null as number | null, name: 'empty cans' },
    lids: { level: supplies.lids, capacity: supplies.lids, refillAtS: null as number | null, name: 'lids' },
  };
  let batch: (ScmCanBatch & { shiftStartS: number; weighed: number; weightG: number }) | null = null;
  let counts: number[] = new Array<number>(CAN_HISTOGRAM.bins).fill(0);
  let lastFillG: number | null = null;
  // Cans made since the last teardown that passed, by batch: what one that fails holds.
  let sincePass = new Map<string, { cans: number; shiftStartS: number }>();
  let output: ScmCanEvent[] = [];
  let sinceVisualS = 0;
  let sinceTeardownS = 0;
  // The night's last cans, checked at the start of the morning.
  let seams = measureSeams(openS);
  let seamsOk = seams.every(passes);
  let lastTeardownS = openS;

  function measureSeams(timeS: number): ScmSeam[] {
    return Array.from({ length: seamer.heads }, (_, i): ScmSeam => {
      const set = setting(timeS, i + 1);
      const heightMm = set.heightMm + seam.sigmaMm * normal();
      const bodyHookMm = set.bodyHookMm + seam.sigmaMm * normal();
      const coverHookMm = set.coverHookMm + seam.sigmaMm * normal();
      return {
        head: i + 1,
        thicknessMm: seamThicknessMm(seam) + seam.sigmaMm * normal(),
        heightMm,
        bodyHookMm,
        coverHookMm,
        overlapPct: seamOverlapPct(seam, heightMm, bodyHookMm, coverHookMm),
        tightnessPct: Math.min(100, set.tightnessPct + seam.tightnessSigmaPct * normal()),
      };
    });
  }

  function passes(one: ScmSeam): boolean {
    return one.overlapPct >= seam.minOverlapPct && one.tightnessPct >= seam.minTightnessPct;
  }

  /** Time left in the daily clean at the end of a step at timeS, or null for a step outside it. */
  function cleaningLeftS(timeS: number): number | null {
    const intoS = (((timeS - canningClean.atS) % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY;
    return intoS > EPS && intoS <= canningClean.durationS + EPS ? Math.max(0, canningClean.durationS - intoS) : null;
  }

  /** A new batch starts with the first can of each shift (D1). */
  function batchAt(timeS: number, log: LogWriter): NonNullable<typeof batch> {
    const startS = shiftStartS(timeS, firstShiftStartS, batchS);
    if (batch && batch.shiftStartS === startS) return batch;
    const code = shiftCode('SCM', startS, firstShiftStartS, batchS);
    batch = { code, madeS: timeS, expiresS: timeS + dayToS(plant.store.shelfLifeDays), cans: 0, shiftStartS: startS, weighed: 0, weightG: 0 };
    counts = new Array<number>(CAN_HISTOGRAM.bins).fill(0);
    log(timeS, 'info', `Canning line: batch ${code} started, best before ${formatDayTime(batch.expiresS).replace(/,.*/, '')}`, tag);
    return batch;
  }

  function teardown(timeS: number, log: LogWriter): void {
    seams = measureSeams(timeS);
    seamsOk = seams.every(passes);
    lastTeardownS = timeS;
    sinceTeardownS = 0;
    sinceVisualS = 0;
    if (seamsOk) {
      totals.teardowns.passed += 1;
      sincePass = new Map();
      return;
    }
    totals.teardowns.failed += 1;
    let held = 0;
    for (const [code, { cans, shiftStartS: startS }] of sincePass) {
      held += cans;
      if (batch && code === batch.code) batch.cans -= cans;
      if (cans > 0) output.push({ kind: 'held', batch: code, shiftStartS: startS, cans });
    }
    totals.cansMade -= held;
    totals.rejects.seamHold += held;
    sincePass = new Map();
    const bad = seams.filter((one) => !passes(one));
    const worst = bad.map((one) => `head ${one.head} ${one.overlapPct < seam.minOverlapPct ? `overlap ${one.overlapPct.toFixed(0)}%` : `tightness ${one.tightnessPct.toFixed(0)}%`}`).join(', ');
    state = 'stopped';
    stopReason = 'seam';
    repairLeftS = seamer.repairS;
    log(timeS, 'bad', `Angelus seamer stopped: teardown failed (${worst}); ${held.toLocaleString('en-US')} cans held since the last that passed`, tag);
  }

  /** One turn of the filler at timeS: a can under each piston. */
  function turn(input: ScmCanningStep, timeS: number, periodS: number): void {
    const { tanks, log } = input;
    const current = batchAt(timeS, log);
    // At most one cylinder a turn draws air.
    const light = rng.next() < lightTurnFrac ? Math.min(pistons - 1, Math.floor(rng.next() * pistons)) : -1;
    // A day is 300,000 cans, so this loop keeps to plain numbers.
    let turnG = 0;
    let under = 0;
    let over = 0;
    let fillG = 0;
    for (let piston = 0; piston < pistons; piston++) {
      fillG = targetG + sigmaG * normal();
      if (piston === light) fillG *= 1 - (LIGHT_CAN_SHORT.min + (LIGHT_CAN_SHORT.max - LIGHT_CAN_SHORT.min) * rng.next());
      turnG += fillG;
      const bin = Math.floor((fillG - CAN_HISTOGRAM.fromG) / CAN_HISTOGRAM.binG);
      counts[bin < 0 ? 0 : bin >= CAN_HISTOGRAM.bins ? CAN_HISTOGRAM.bins - 1 : bin] += 1;
      if (fillG < underBelowG) under += 1;
      else if (fillG > overAboveG) over += 1;
    }
    lastFillG = fillG;
    current.weighed += pistons;
    current.weightG += turnG;
    totals.rejects.underFill += under;
    totals.rejects.overFill += over;
    let good = pistons - under - over;
    const drawnKg = gToKg(turnG);
    tanks.draw(drawnKg);
    totals.drawnKg += drawnKg;
    totals.turns += 1;
    totals.cansFilled += pistons;
    totals.runS += periodS;
    for (const store of [supply.cans, supply.lids]) {
      store.level -= pistons;
      if (store.refillAtS === null && store.level <= supplies.refillBelowFrac * store.capacity) store.refillAtS = timeS + supplies.refillS;
    }
    sinceVisualS += periodS;
    sinceTeardownS += periodS;
    const testing = sinceTeardownS >= seamer.teardownEveryS - EPS;
    const taken = testing ? Math.min(seamer.heads, good) : 0;
    good -= taken;
    totals.cansTaken += taken;
    totals.cansMade += good;
    current.cans += good;
    const pass = sincePass.get(current.code);
    if (pass) pass.cans += good;
    else sincePass.set(current.code, { cans: good, shiftStartS: current.shiftStartS });
    const last = output.at(-1);
    if (last?.kind === 'made' && last.batch === current.code) last.cans += good;
    else if (good > 0) output.push({ kind: 'made', batch: current.code, shiftStartS: current.shiftStartS, cans: good });
    if (testing) teardown(timeS, log);
    else if (sinceVisualS >= seamer.visualEveryS - EPS) {
      sinceVisualS -= seamer.visualEveryS;
      totals.visualChecks += 1;
    }
  }

  return {
    drain() {
      const out = output;
      output = [];
      return out;
    },
    step(input) {
      const { dtS, timeS, log } = input;
      for (const key of ['cans', 'lids'] as const) {
        const store = supply[key];
        if (store.refillAtS !== null && timeS >= store.refillAtS - EPS) {
          store.level = store.capacity;
          store.refillAtS = null;
          totals.refills[key] += 1;
        }
      }
      // The daily clean comes before everything else; a repair that is under way goes on beside it.
      const leftS = cleaningLeftS(timeS);
      if (repairLeftS > 0) repairLeftS = Math.max(0, repairLeftS - dtS);
      if (leftS !== null) {
        if (state !== 'cleaning') log(timeS, 'info', 'Canning line cleaning: the Elmar filler taken apart, washed and sterilized', tag);
        state = 'cleaning';
        stopReason = null;
        cleanLeftS = leftS;
        turnClockS = 0;
        totals.cleaningS += dtS;
        // The first cans after a clean are cut open.
        sinceTeardownS = seamer.teardownEveryS;
        return;
      }
      cleanLeftS = 0;
      if (repairLeftS > EPS) {
        state = 'stopped';
        stopReason = 'seam';
        totals.stoppedS.seam += dtS;
        turnClockS = 0;
        return;
      }
      const was = { state, stopReason };
      if (was.stopReason === 'seam') {
        // The rolls are set; the first cans after the stop are cut open.
        sinceTeardownS = seamer.teardownEveryS;
        log(timeS, 'ok', 'Angelus seamer runs again: the seaming rolls are set, the first cans go to the seam bench', tag);
      }
      state = 'running';
      stopReason = null;
      const periodS = hToS(pistons / input.rateCansPerH);
      turnClockS += dtS;
      let short: 'cans' | 'lids' | null = null;
      let starved = false;
      while (turnClockS >= periodS - EPS) {
        if (supply.cans.level < pistons) short = 'cans';
        else if (supply.lids.level < pistons) short = 'lids';
        else if (input.tanks.availableKg() < turnNeedKg) starved = true;
        if (short || starved) break;
        turn(input, timeS - (turnClockS - periodS), periodS);
        turnClockS -= periodS;
        // A teardown that failed ends the step's turns.
        if (repairLeftS > EPS) break;
      }
      if (repairLeftS > EPS) {
        state = 'stopped';
        stopReason = 'seam';
        turnClockS = 0;
        return;
      }
      // A turn that cannot run waits at its start, owing nothing.
      if (turnClockS > periodS) turnClockS = periodS;
      if (short) {
        if (was.stopReason !== short) log(timeS, 'bad', `Canning line stopped: out of ${supply[short].name}, waiting for the refill`, tag);
        state = 'stopped';
        stopReason = short;
        totals.stoppedS[short] += dtS;
      } else if (starved) {
        if (was.state !== 'starved') log(timeS, 'warn', 'Canning line waiting: no crystallizing tank is ready', tag);
        state = 'starved';
        totals.starvedS += dtS;
      } else if (was.stopReason === 'cans' || was.stopReason === 'lids') {
        log(timeS, 'ok', `Canning line runs again: the ${supply[was.stopReason].name} are refilled`, tag);
      }
    },
    view(timeS, rateCansPerH, feed) {
      const running = state === 'running';
      const density = densityKgPerL(plant.recipe, feed.solidsPct);
      const pct = ({ level, capacity }: { level: number; capacity: number }): number => (100 * level) / capacity;
      return {
        state,
        stopReason,
        remainingS: state === 'cleaning' ? cleanLeftS : stopReason === 'seam' ? repairLeftS : 0,
        cansPerH: running ? rateCansPerH : 0,
        cansMade: totals.cansMade,
        rejects: { ...totals.rejects },
        cansTaken: totals.cansTaken,
        filler: {
          rpm: running ? machineRpm(rateCansPerH, pistons) : 0,
          pistons,
          strokeMm: strokeMm(targetG, density, filler.boreMm),
          densityKgPerL: density,
          lastFillG,
          meanFillG: batch && batch.weighed > 0 ? batch.weightG / batch.weighed : null,
        },
        fillHistogram: { fromG: CAN_HISTOGRAM.fromG, binG: CAN_HISTOGRAM.binG, counts: [...counts] },
        seamer: {
          rpm: running ? machineRpm(rateCansPerH, seamer.heads) : 0,
          heads: seamer.heads,
          seams: seams.map((one) => ({ ...one })),
          ok: seamsOk,
          lastTeardownS,
          nextVisualS: running ? timeS + Math.max(0, seamer.visualEveryS - sinceVisualS) : null,
          nextTeardownS: running ? timeS + Math.max(0, seamer.teardownEveryS - sinceTeardownS) : null,
          visualChecks: totals.visualChecks,
          teardowns: { ...totals.teardowns },
        },
        supply: { cansPct: pct(supply.cans), lidsPct: pct(supply.lids) },
        currentBatch: batch ? { code: batch.code, madeS: batch.madeS, expiresS: batch.expiresS, cans: batch.cans } : null,
      };
    },
    totals: () => ({ ...totals, rejects: { ...totals.rejects }, stoppedS: { ...totals.stoppedS }, refills: { ...totals.refills }, teardowns: { ...totals.teardowns } }),
  };
}

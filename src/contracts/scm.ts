import type { TankLevel } from './snapshot';

/**
 * The sweetened condensed milk (SCM) line (plan 13, D34–D38; contracts v13): stages 17–22 beyond their per-stage values.
 * Standardized milk is forewarmed and thickened in a three-effect evaporator, which draws in the sugar syrup halfway;
 * the condensed milk is flash cooled, seeded with fine lactose and left to crystallize in stirred tanks; an Elmar piston
 * filler and an Angelus seamer put it in 397 g cans. Its masses are in kilograms: a litre of it weighs 1.3 kg, so the
 * other lines' "litres count as kilograms" (D13) holds only for its milk.
 */

/** Something held by weight: a crystallizing tank, the sugar silo. The 3D view fills it to levelKg ÷ capacityKg. */
export interface MassLevel {
  levelKg: number;
  capacityKg: number;
}

/**
 * What the evaporator (stage 18) does: sends condensed milk on to the flash cooler; starts after a clean, its milk going
 * round until it is thick enough; keeps milk going round because its total solids have left the sugar ratio's limits;
 * stands by while no tank is free; or runs its clean.
 */
export type ScmEvaporatorMode = 'production' | 'starting' | 'recirculating' | 'standby' | 'cleaning';

export const SCM_EVAPORATOR_MODES: readonly ScmEvaporatorMode[] = ['production', 'starting', 'recirculating', 'standby', 'cleaning'];

/** A crystallizing tank's cycle (stage 20): fill, cool and crystallize under the agitator, wait, feed the filler, rinse. */
export type ScmTankState = 'empty' | 'filling' | 'crystallizing' | 'ready' | 'emptying' | 'cleaning';

export const SCM_TANK_STATES: readonly ScmTankState[] = ['empty', 'filling', 'crystallizing', 'ready', 'emptying', 'cleaning'];

/** One of the four crystallizing tanks (stage 20). */
export interface ScmTank extends MassLevel {
  state: ScmTankState;
  tempC: number;
  /** Total solids of what it holds; 0 while it holds nothing. */
  solidsPct: number;
  /** How much of the lactose that can crystallize has done so, 0–100. */
  crystallizedPct: number;
  /** Size of its lactose crystals now: they grow on the seed (H141). */
  crystalUm: number;
  /** Sim time it is ready for the filler, or was; null while it fills or holds nothing. */
  readyAtS: number | null;
}

/** What the canning line (stage 21) does; `stopReason` says why it stopped. */
export type ScmCanningState = 'running' | 'starved' | 'stopped' | 'cleaning';

export const SCM_CANNING_STATES: readonly ScmCanningState[] = ['running', 'starved', 'stopped', 'cleaning'];

/** Why the canning line stopped: the empty cans or the lids ran out, or a seam teardown failed. */
export type ScmStopReason = 'cans' | 'lids' | 'seam';

export const SCM_STOP_REASONS: readonly ScmStopReason[] = ['cans', 'lids', 'seam'];

/** One can's double seam, as the seam bench measures it (H144): millimetres, and percentages worked out from them. */
export interface ScmSeam {
  /** The seaming head that closed the can, from 1. */
  head: number;
  thicknessMm: number;
  heightMm: number;
  bodyHookMm: number;
  coverHookMm: number;
  /** How much of the seam's inside length the two hooks overlap. */
  overlapPct: number;
  /** How far the cover hook is ironed free of wrinkles. */
  tightnessPct: number;
}

/** The batch the canning line fills now, one a shift (D1), coded on every can's lid. */
export interface ScmCanBatch {
  /** "SCM-008-1": the line, the day of the shift's start, the shift's number from 06:00. */
  code: string;
  /** The batch's first can, and its best-before date. */
  madeS: number;
  expiresS: number;
  /** Good cans so far. */
  cans: number;
}

/** Stage 21: the depalletizer and can steriliser, the Elmar rotary piston filler, the Angelus seamer and their checks. */
export interface ScmCanningSnapshot {
  state: ScmCanningState;
  stopReason: ScmStopReason | null;
  /** Time left in the daily clean or a seam repair; 0 otherwise. */
  remainingS: number;
  /** Cans filled per hour now; 0 while it stands. */
  cansPerH: number;
  /** Good cans since the plant opened: filled, seamed and passed by the checkweigher. */
  cansMade: number;
  /** Cans thrown out since the plant opened, by cause; `seamHold` are those held by a teardown that failed. */
  rejects: { underFill: number; overFill: number; seamHold: number };
  /** Cans cut open on the seam bench since the plant opened. */
  cansTaken: number;
  /** The Elmar filler: a can for each piston a turn (H143). */
  filler: {
    rpm: number;
    pistons: number;
    /** The stroke that gives the target weight at the milk's density, which the checkweigher keeps trimming. */
    strokeMm: number;
    /** The milk's density in its bowl. */
    densityKgPerL: number;
    /** The last can's fill weight, and the mean of the batch so far; null before the first. */
    lastFillG: number | null;
    meanFillG: number | null;
  };
  /** This batch's fill weights: counts[i] cans weighed from fromG + i × binG; the end bins take the rest. */
  fillHistogram: { fromG: number; binG: number; counts: number[] };
  /** The Angelus seamer: a can for each seaming head a turn. */
  seamer: {
    rpm: number;
    heads: number;
    /** The last teardown, a can from each head. */
    seams: ScmSeam[];
    /** Whether every seam of the last teardown met the limits. */
    ok: boolean;
    lastTeardownS: number;
    /** Sim time of the next visual check and teardown if the line keeps running; null while it does not run. */
    nextVisualS: number | null;
    nextTeardownS: number | null;
    visualChecks: number;
    teardowns: { passed: number; failed: number };
  };
  /** How full the empty-can and lid supplies are. */
  supply: { cansPct: number; lidsPct: number };
  /** The batch it fills; null before its first can. */
  currentBatch: ScmCanBatch | null;
}

/**
 * Where a batch of cans stands (stage 22): being filled; on hold until its yeast and mould plates are read; released, to
 * ship oldest first; or gone.
 */
export type ScmBatchState = 'open' | 'hold' | 'released';

export const SCM_BATCH_STATES: readonly ScmBatchState[] = ['open', 'hold', 'released'];

/** One shift's cans in the store. */
export interface ScmStoreBatch {
  code: string;
  state: ScmBatchState;
  cans: number;
  /** Pallets still in the store. */
  pallets: number;
  /** Sim time its plates are read and it is released; null while it is being filled. */
  releaseS: number | null;
}

export type ScmTruckState = 'arriving' | 'loading';

/** Stage 22: labelled, packed in trays and on pallets, held at room temperature and shipped. */
export interface ScmStoreSnapshot {
  tempC: number;
  /** Every batch in the store, oldest first. */
  batches: ScmStoreBatch[];
  /** Pallets in the store, those held and those released; and how many it has room for. */
  palletsHeld: number;
  palletsReleased: number;
  positions: number;
  /** The open pallet at the palletizer: trays on it so far. */
  openTrays: number;
  traysMade: number;
  palletsMade: number;
  /** The truck at the store's dock, if one is. */
  truck: { id: number; state: ScmTruckState; pallets: number; load: number; untilS: number } | null;
  trucksShipped: number;
  palletsShipped: number;
}

/** The SCM group of the KPI strip. */
export interface ScmKpis {
  /** Condensed milk from the evaporator now. */
  scmKgPerH: number;
  /** Sugar in the condensed milk's water, at the evaporator's outlet. */
  sugarRatioPct: number;
  /** Lactose crystal size in the tank that feeds the filler. */
  crystalUm: number;
  cansPerH: number;
  cansMade: number;
  palletsHeld: number;
  trucksShipped: number;
}

export interface ScmSnapshot {
  /** Stage 17: the line's own raw-milk silo, and the milk standardized to the recipe's fat. */
  milk: { rawLph: number; milkKgPerH: number; fatPct: number; snfPct: number; silo: TankLevel };
  /** Stage 17: the sugar, dissolved to a syrup and heated. */
  sugar: { sugarKgPerH: number; syrupKgPerH: number; syrupPct: number; syrupC: number; silo: MassLevel };
  /** Stage 18: forewarming and the evaporator. */
  evaporator: {
    mode: ScmEvaporatorMode;
    /** Time left in the clean; 0 otherwise. */
    modeRemainingS: number;
    forewarmC: number;
    forewarmHoldS: number;
    /** What goes in, and what the effects boil off. */
    milkKgPerH: number;
    syrupKgPerH: number;
    waterKgPerH: number;
    /** Condensed milk to the flash cooler; 0 unless it is producing. */
    scmKgPerH: number;
    /** Total solids at the outlet, and the sugar in its water, 0 in a clean; the ratio must stay within its limits (H140). */
    solidsPct: number;
    sugarRatioPct: number;
    inLimits: boolean;
    /** Each effect's milk temperature, and the total solids it leaves with; 0 while nothing boils. */
    effects: { boilC: number; solidsPct: number }[];
    /** Production since the last clean, and how long it may run between two. */
    runSinceCleanS: number;
    runLimitS: number;
  };
  /** Stage 19: flash cooling and seeding. */
  cooling: {
    flowKgPerH: number;
    inletC: number;
    outletC: number;
    /** Lactose dissolved per 100 g of water at the set end point, and what stays dissolved once cold. */
    lactoseGPer100G: number;
    finalLactoseGPer100G: number;
    /** The fine lactose dosed, as a share of the condensed milk, and per hour. */
    seedPct: number;
    seedKgPerH: number;
    /** The crystal size this dose gives once the milk has crystallized (H141), and the largest that still feels smooth. */
    crystalUm: number;
    smoothMaxUm: number;
  };
  /** Stage 20. */
  tanks: ScmTank[];
  /** Stage 21. */
  canning: ScmCanningSnapshot;
  /** Stage 22. */
  store: ScmStoreSnapshot;
  kpis: ScmKpis;
  /** The evaporator's and the forewarmer's steam and the boiler's gas for it, counted apart from the other lines'. */
  energy: { steamKgPerH: number; gasKw: number; steamKg: number; gasKwh: number };
}

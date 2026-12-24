// The condensed milk line's pipes (phase 32): the routes between the machines of equipment/scm/layout.ts, coloured and
// flowing from the line's own measuring points (contracts v13) the way the milk's and the yogurt wing's are. pipes.ts
// builds them, in one mesh with the yogurt wing's plain runs.
import type { PointM } from './layout';
import * as at from './equipment/scm/layout';
import { FILLER_HEIGHTS_M, FOREWARMER_ROWS_M } from './equipment/scm/machines';
import type { PipeRun, PipeTemp, RouteVertex } from './pipes';

const RADIUS_M = 0.07;
const JOINT_RADIUS_M = RADIUS_M * 1.05;

/** Low lines run at a pump's height, the two that cross the hall over a person's head. */
const LOW_Y_M = 0.3;
const HEADER_Y_M = 5.3;
const TO_FILLER_Y_M = 2.85;

const { effectsXM, zM: effectZM, calandria, separator: vapourSeparator } = at.EVAPORATOR;
const separatorZM = effectZM + vapourSeparator.dzM;
/** Over the calandrias: the milk is fed at the top of each and falls down its tubes. */
const OVER_EFFECTS_Y_M = calandria.toM + 0.55;
const INTO_EFFECT_Y_M = calandria.toM + 0.27;

/** Up a riser in front of the frame, over, and down into the top of effect `i`. */
const intoEffect = (i: number, riserXM: number, riserZM: number, fromYM: number, temp: PipeTemp): RouteVertex[] => [
  [riserXM, fromYM, riserZM, temp],
  [riserXM, OVER_EFFECTS_Y_M, riserZM, temp],
  [effectsXM[i], OVER_EFFECTS_Y_M, riserZM, temp],
  [effectsXM[i], OVER_EFFECTS_Y_M, effectZM, temp],
  [effectsXM[i], INTO_EFFECT_Y_M, effectZM, temp],
];

const separatorBowlXM = at.SEPARATOR.xM - 0.28;
const milkTank = at.MILK_TANK;
const syrupTank = at.SYRUP_TANK;
const warmer = at.FOREWARMER;
const warmerEndM = warmer.lengthM / 2 - 0.08;

/** The raw milk through the separator, which sets its fat, into the standardized milk's tank. */
const STANDARDIZE_RUN: PipeRun = {
  id: 's-standardize',
  castShadow: false,
  paths: [
    { radiusM: RADIUS_M, vertices: [[separatorBowlXM, 0.92, 33.82, 'sSilo'], [separatorBowlXM, 0.92, at.SEPARATOR.zM - 0.46, 'sSilo']] },
    { radiusM: RADIUS_M, vertices: [[separatorBowlXM + 0.45, 1, at.SEPARATOR.zM + 0.1, 'sMilkTank'], [milkTank.xM - milkTank.radiusM + 0.01, 1, at.SEPARATOR.zM + 0.1, 'sMilkTank']] },
  ],
};

/** The milk to the forewarmer and over to the first effect, and the syrup to the second, where it is drawn in (D35). */
const FEED_RUN: PipeRun = {
  id: 's-feed',
  castShadow: false,
  paths: [
    {
      radiusM: RADIUS_M,
      vertices: [
        [milkTank.xM, 0.24, milkTank.zM - 0.14, 'sMilkTank'],
        [milkTank.xM, 0.24, 34.85, 'sMilkTank'],
        [-3.95, 0.24, 34.85, 'sMilkTank'],
        [-3.95, 0.24, warmer.zM, 'sMilkTank'],
        [-3.95, FOREWARMER_ROWS_M[0], warmer.zM, 'sMilkTank'],
        [warmer.xM - warmerEndM, FOREWARMER_ROWS_M[0], warmer.zM, 'sMilkTank'],
      ],
    },
    {
      radiusM: RADIUS_M,
      vertices: [
        [warmer.xM + warmerEndM, FOREWARMER_ROWS_M[2], warmer.zM, 'sForewarmer'],
        [-1.05, FOREWARMER_ROWS_M[2], warmer.zM, 'sForewarmer'],
        ...intoEffect(0, -1.05, 32.93, FOREWARMER_ROWS_M[2], 'sForewarmer'),
      ],
    },
    {
      radiusM: RADIUS_M,
      vertices: [
        [syrupTank.xM + 0.77, 0.9, syrupTank.zM - 0.18, 'sSyrup'],
        [-4.2, 0.9, syrupTank.zM - 0.18, 'sSyrup'],
        [-4.2, 0.9, 34.6, 'sSyrup'],
        [effectsXM[1], 0.9, 34.6, 'sSyrup'],
        [effectsXM[1], 1.5, 34.6, 'sSyrup'],
        [effectsXM[1], 1.5, separatorZM + vapourSeparator.radiusM - 0.01, 'sSyrup'],
      ],
    },
  ],
};

/** From each effect's separator to the top of the next, a little cooler each time. */
const EFFECTS_RUN: PipeRun = {
  id: 's-effects',
  castShadow: false,
  paths: [0, 1].map((i) => {
    const temp: PipeTemp = { from: 'sForewarmer', to: 'sEvaporator', frac: i / (effectsXM.length - 1) };
    const riserXM = effectsXM[i + 1] - 0.65;
    const riserZM = separatorZM - 0.5;
    return {
      radiusM: RADIUS_M,
      vertices: [
        [effectsXM[i], vapourSeparator.fromM, separatorZM, temp],
        [effectsXM[i], 0.4, separatorZM, temp],
        [riserXM, 0.4, separatorZM, temp],
        ...intoEffect(i + 1, riserXM, riserZM, 0.4, temp),
      ],
    };
  }),
};

const [meterXM, meterYM, meterZM] = at.DENSITY_METER;
const cooler = at.FLASH_COOLER;
/** Where the flash cooler's pump sends the cooled milk out, and where the lactose seed joins it. */
const PUMP_OUT_X_M = cooler.xM + 0.02;
const SEED_Z_M = cooler.zM + 0.65;

/** Condensed: past the density meter into the flash cooler. */
const COOLER_RUN: PipeRun = {
  id: 's-cooler',
  castShadow: false,
  paths: [
    {
      radiusM: RADIUS_M,
      vertices: [
        [effectsXM[2], vapourSeparator.fromM, separatorZM, 'sEvaporator'],
        [effectsXM[2], meterYM, separatorZM, 'sEvaporator'],
        [meterXM, meterYM, separatorZM, 'sEvaporator'],
        [meterXM, meterYM, meterZM - 0.17, 'sEvaporator'],
      ],
    },
    {
      radiusM: RADIUS_M,
      vertices: [
        [meterXM, meterYM, meterZM + 0.17, 'sEvaporator'],
        [meterXM, meterYM, cooler.zM, 'sEvaporator'],
        [meterXM, 2.7, cooler.zM, 'sEvaporator'],
        [cooler.xM - cooler.radiusM + 0.01, 2.7, cooler.zM, 'sEvaporator'],
      ],
    },
    { radiusM: RADIUS_M, vertices: [[cooler.xM, cooler.legsM, cooler.zM, 'sFlashCooler'], [cooler.xM, 0.44, cooler.zM, 'sFlashCooler']] },
  ],
};

/** Between the two rows of tanks: the header that fills them runs over the gap, the manifold they empty into under it. */
const GAP_Z_M = (at.CRYSTALLIZERS[0].zM + at.CRYSTALLIZERS[2].zM) / 2;
const RISER_X_M = 5.4;
/** The riser to the filler, just past the last tanks and inside their hall. */
const RISER_TO_FILLER_X_M = 11.1;
/** Each tank's inlet and outlet pipe stands this far east of its middle, clear of its drive, its panel and its legs. */
const TANK_PIPE_DX_M = 0.35;
const tankPipeXM = (v: at.VesselM): number => v.xM + TANK_PIPE_DX_M;
/** The inlet comes down through the dome's edge nearest the header. */
const inletZM = (v: at.VesselM): number => v.zM + Math.sign(GAP_Z_M - v.zM) * 1.0;
const tankColumns = [at.CRYSTALLIZERS[0], at.CRYSTALLIZERS[1]].map(tankPipeXM);
const [firstColumnXM, lastColumnXM] = tankColumns;

/** Cooled and seeded, up and along the header, and down into each crystallizing tank. */
const TANKS_RUN: PipeRun = {
  id: 's-tanks',
  castShadow: false,
  paths: [
    {
      radiusM: RADIUS_M,
      vertices: [
        [PUMP_OUT_X_M, LOW_Y_M, cooler.zM + 0.24, 'sFlashCooler'],
        [PUMP_OUT_X_M, LOW_Y_M, cooler.zM + 0.8, 'sFlashCooler'],
        [RISER_X_M, LOW_Y_M, cooler.zM + 0.8, 'sFlashCooler'],
        [RISER_X_M, HEADER_Y_M, cooler.zM + 0.8, 'sFlashCooler'],
        [RISER_X_M, HEADER_Y_M, GAP_Z_M, 'sFlashCooler'],
        [lastColumnXM, HEADER_Y_M, GAP_Z_M, 'sFlashCooler'],
      ],
    },
    ...at.CRYSTALLIZERS.map((v): PipeRun['paths'][number] => ({
      radiusM: RADIUS_M,
      vertices: [
        [tankPipeXM(v), HEADER_Y_M, GAP_Z_M, 'sFlashCooler'],
        [tankPipeXM(v), HEADER_Y_M, inletZM(v), 'sFlashCooler'],
        [tankPipeXM(v), at.vesselTopM(v) - 0.12, inletZM(v), 'sFlashCooler'],
      ],
    })),
  ],
  joints: [
    { at: [PUMP_OUT_X_M, LOW_Y_M, SEED_Z_M, 'sFlashCooler'], radiusM: JOINT_RADIUS_M },
    ...tankColumns.map((xM) => ({ at: [xM, HEADER_Y_M, GAP_Z_M, 'sFlashCooler'] as RouteVertex, radiusM: JOINT_RADIUS_M })),
  ],
};

/** Out of the tanks' cones, along the manifold and over to the Elmar's bowl. */
const FILLER_RUN: PipeRun = {
  id: 's-filler',
  castShadow: false,
  paths: [
    ...at.CRYSTALLIZERS.map((v): PipeRun['paths'][number] => ({
      radiusM: RADIUS_M,
      vertices: [
        [v.xM, v.legsM + 0.02, v.zM, 'sTank'],
        [v.xM, LOW_Y_M, v.zM, 'sTank'],
        [tankPipeXM(v), LOW_Y_M, v.zM, 'sTank'],
        [tankPipeXM(v), LOW_Y_M, GAP_Z_M, 'sTank'],
      ],
    })),
    {
      radiusM: RADIUS_M,
      vertices: [
        [firstColumnXM, LOW_Y_M, GAP_Z_M, 'sTank'],
        // Up at the tanks' end, so the walkway to the canning hall passes under it (phase 33).
        [RISER_TO_FILLER_X_M, LOW_Y_M, GAP_Z_M, 'sTank'],
        [RISER_TO_FILLER_X_M, TO_FILLER_Y_M, GAP_Z_M, 'sTank'],
        [11.95, TO_FILLER_Y_M, GAP_Z_M, 'sTank'],
        [11.95, TO_FILLER_Y_M, at.FILLER.zM, 'sFiller'],
        [at.FILLER.xM, TO_FILLER_Y_M, at.FILLER.zM, 'sFiller'],
        [at.FILLER.xM, FILLER_HEIGHTS_M.bowlTop + 0.03, at.FILLER.zM, 'sFiller'],
      ],
    },
  ],
  joints: tankColumns.map((xM) => ({ at: [xM, LOW_Y_M, GAP_Z_M, 'sTank'] as RouteVertex, radiusM: JOINT_RADIUS_M })),
};

/** The line's runs, in flow order. None casts a shadow or takes a click, so pipes.ts can draw them as one mesh. */
export const SCM_RUNS: readonly PipeRun[] = [STANDARDIZE_RUN, FEED_RUN, EFFECTS_RUN, COOLER_RUN, TANKS_RUN, FILLER_RUN];

/** The line's plain steel lines: the lactose seed from its doser into the flash cooler's outlet. */
export const SCM_UTILITY_PATHS: readonly { pointsM: readonly PointM[]; radiusM: number }[] = [
  {
    radiusM: 0.03,
    pointsM: [
      [at.SEED_DOSER.xM + 0.3, 0.28, at.SEED_DOSER.zM],
      [at.SEED_DOSER.xM + 0.6, 0.28, at.SEED_DOSER.zM],
      [at.SEED_DOSER.xM + 0.6, 0.28, SEED_Z_M],
      [PUMP_OUT_X_M, 0.28, SEED_Z_M],
    ],
  },
];

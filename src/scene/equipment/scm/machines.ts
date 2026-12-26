// The condensed milk line's machines (phase 32): what each is called, what its label says, and its static parts, drawn
// into the hall's one mesh (hall.ts) in world metres. What moves in and on them is processMotion.ts's, canLine.ts's and
// storeMotion.ts's.
import { t, tr } from '../../../i18n';
import type { ScmSnapshot, ScmStageId, Snapshot } from '../../../contracts';
import plantJson from '../../../data/plant.json';
import type { PointM } from '../../layout';
import { labelValue } from '../liquid/readings';
import type { Finish, Parts } from './hall';
import * as at from './layout';
import { canningText, crystalRing, evaporatorText, fracOf, leastOverlapPct, nextReleaseH, rejectedCans, tankText, truckText } from './readings';

export interface HallMachine {
  readonly id: string;
  readonly stage: ScmStageId;
  readonly label: string;
  readonly labelAnchorM: PointM;
  draw(m: Parts): void;
  labelText(scm: ScmSnapshot, snapshot: Snapshot): string;
  labelRing?(scm: ScmSnapshot): number | null;
}

const QUARTER = Math.PI / 2;
/** A round part lying along x, or along z. */
const ALONG_X = { rotationRad: [0, 0, QUARTER] } as const;
const ALONG_Z = { rotationRad: [QUARTER, 0, 0] } as const;

/* shared pieces */

/** A vessel on its legs: its cone, body and dome, and a ring where the body meets each. */
function vessel(m: Parts, v: at.VesselM, finish: Finish, legs: number): void {
  const bodyFromM = v.legsM + v.coneM;
  m.legs([v.xM, v.zM], v.radiusM * 0.84, bodyFromM, legs, 0.04 + v.radiusM * 0.03);
  if (v.coneM > 0) m.part('coneDown', 'steel', [v.xM, v.legsM + v.coneM / 2, v.zM], [v.radiusM, v.coneM, v.radiusM]);
  m.part('cyl', finish, [v.xM, bodyFromM + v.bodyM / 2, v.zM], [v.radiusM, v.bodyM, v.radiusM]);
  m.part('dome', finish, [v.xM, bodyFromM + v.bodyM, v.zM], [v.radiusM, v.domeM, v.radiusM]);
  for (const yM of [bodyFromM + 0.05, bodyFromM + v.bodyM - 0.02]) m.part('ring', 'steelDark', [v.xM, yM, v.zM], [v.radiusM, 0.8, v.radiusM]);
}

/** The dark strip a level gauge's bar rises in, on a vessel's south face (processMotion.ts draws the bar). */
export const gaugeStrip = (v: at.VesselM): { xM: number; zM: number; fromM: number; heightM: number; widthM: number } => ({
  xM: v.xM,
  zM: v.zM + v.radiusM + 0.02,
  fromM: v.legsM + v.coneM + v.bodyM * 0.06,
  heightM: v.bodyM * 0.88,
  widthM: Math.max(0.12, v.radiusM * 0.16),
});
function gauge(m: Parts, v: at.VesselM): void {
  const strip = gaugeStrip(v);
  m.box('dark', [strip.xM, strip.fromM + strip.heightM / 2, strip.zM], [strip.widthM + 0.08, strip.heightM + 0.08, 0.06]);
}

/** A ladder up a wall that faces `outRad` (0 is +z, the south), its foot at (x, z). */
function ladder(m: Parts, xM: number, zM: number, outRad: number, fromM: number, toM: number): void {
  const halfM = 0.2;
  const dx = Math.cos(outRad) * halfM;
  const dz = -Math.sin(outRad) * halfM;
  for (const side of [-1, 1]) m.tube('steelDark', [xM + side * dx, fromM, zM + side * dz], [xM + side * dx, toM, zM + side * dz], 0.025);
  for (let yM = fromM + 0.25; yM < toM - 0.1; yM += 0.35) m.box('steelDark', [xM, yM, zM], [halfM * 2, 0.03, 0.03], { rotationRad: [0, outRad, 0] });
}

/** A motor standing on a vessel's top, over the shaft of its agitator: the coupling turns in the gap (processMotion.ts). */
export const AGITATOR_GAP_M = 0.22;
function agitatorDrive(m: Parts, xM: number, topM: number, zM: number, sizeM: number): void {
  m.part('cylLo', 'steelDark', [xM, topM, zM], [sizeM, 0.1, sizeM]);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) m.box('steelDark', [xM + sx * sizeM * 0.62, topM + 0.05 + AGITATOR_GAP_M / 2, zM + sz * sizeM * 0.62], [0.04, AGITATOR_GAP_M, 0.04]);
  m.part('cylLo', 'steelDark', [xM, topM + 0.09 + AGITATOR_GAP_M, zM], [sizeM * 0.95, 0.08, sizeM * 0.95]);
  m.part('cylLo', 'paint', [xM, topM + 0.13 + AGITATOR_GAP_M + sizeM * 0.9, zM], [sizeM * 0.72, sizeM * 1.8, sizeM * 0.72]);
}

/** An operator's panel on a post, facing south. */
function panel(m: Parts, xM: number, yM: number, zM: number, widthM: number, heightM: number, fromM = 0): void {
  m.box('steelDark', [xM, (fromM + yM - heightM / 2) / 2, zM], [0.07, yM - heightM / 2 - fromM, 0.07]);
  m.box('dark', [xM, yM, zM], [widthM, heightM, 0.09]);
}

/** Four posts and the beams that join their tops. */
function frame(m: Parts, finish: Finish, xM: number, zM: number, lengthM: number, depthM: number, heightM: number, thickM: number): void {
  const hx = (lengthM - thickM) / 2;
  const hz = (depthM - thickM) / 2;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box(finish, [xM + sx * hx, heightM / 2, zM + sz * hz], [thickM, heightM, thickM]);
  for (const sz of [-1, 1]) m.box(finish, [xM, heightM - thickM / 2, zM + sz * hz], [lengthM, thickM, thickM]);
  for (const sx of [-1, 1]) m.box(finish, [xM + sx * hx, heightM - thickM / 2, zM], [thickM, thickM, depthM]);
}

/** A straight belt from one point to another on the floor plan, its top at `topM`: the belt, its sides and its legs. */
function belt(m: Parts, from: readonly [number, number], to: readonly [number, number], topM: number, widthM: number): void {
  const alongX = Math.abs(to[0] - from[0]) > Math.abs(to[1] - from[1]);
  const lengthM = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const xM = (from[0] + to[0]) / 2;
  const zM = (from[1] + to[1]) / 2;
  const size = (l: number, y: number, w: number): readonly [number, number, number] => (alongX ? [l, y, w] : [w, y, l]);
  m.box('rubber', [xM, topM - 0.02, zM], size(lengthM, 0.04, widthM));
  for (const side of [-1, 1]) {
    const off = side * (widthM / 2 + 0.015);
    m.box('steelDark', [xM + (alongX ? 0 : off), topM - 0.045, zM + (alongX ? off : 0)], size(lengthM, 0.11, 0.03));
  }
  const legs = Math.max(2, Math.round(lengthM / 1.4) + 1);
  for (let i = 0; i < legs; i++) {
    const t = (i + 0.5) / legs - 0.5;
    m.box('steelDark', [xM + (alongX ? t * lengthM : 0), (topM - 0.1) / 2, zM + (alongX ? 0 : t * lengthM)], size(0.05, topM - 0.1, widthM + 0.04));
  }
}

/** A bed of rollers for pallets, its top at ROLLER_TOP_M, the rollers lying across the way the pallets go. */
function rollers(m: Parts, xM: number, zM: number, lengthM: number, depthM: number, along: 'x' | 'z'): void {
  const topM = at.ROLLER_TOP_M;
  const across = along === 'x' ? depthM : lengthM;
  const way = along === 'x' ? lengthM : depthM;
  for (const side of [-1, 1]) {
    const off = side * (across / 2 - 0.04);
    m.box('steelDark', along === 'x' ? [xM, topM - 0.12, zM + off] : [xM + off, topM - 0.12, zM], along === 'x' ? [lengthM, 0.16, 0.08] : [0.08, 0.16, depthM]);
    for (const end of [-1, 1]) {
      const e = end * (way / 2 - 0.1);
      m.box('steelDark', along === 'x' ? [xM + e, (topM - 0.2) / 2, zM + off] : [xM + off, (topM - 0.2) / 2, zM + e], [0.08, topM - 0.2, 0.08]);
    }
  }
  const count = Math.max(3, Math.round(way / 0.16));
  for (let i = 0; i < count; i++) {
    const t = ((i + 0.5) / count - 0.5) * way;
    m.part('cyl8', 'steel', along === 'x' ? [xM + t, topM - 0.04, zM] : [xM, topM - 0.04, zM + t], [0.04, across - 0.16, 0.04], along === 'x' ? ALONG_Z : ALONG_X);
  }
}

/* stage 17 */

const milkSilo: HallMachine = {
  id: 'scm-milk-silo',
  stage: 17,
  label: 'Raw milk silo',
  labelAnchorM: [at.MILK_SILO.xM, at.vesselTopM(at.MILK_SILO) + 1.0, at.MILK_SILO.zM],
  draw(m) {
    const v = at.MILK_SILO;
    vessel(m, v, 'steel', 6);
    gauge(m, v);
    agitatorDrive(m, v.xM, at.vesselTopM(v), v.zM, 0.22);
    ladder(m, v.xM - Math.sin(0.85) * (v.radiusM + 0.1), v.zM + Math.cos(0.85) * (v.radiusM + 0.1), -0.85, 0, at.vesselTopM(v) + 0.3);
    m.part('cylLo', 'steelDark', [v.xM + 0.85, 1.35, v.zM + 1.46], [0.28, 0.14, 0.28], ALONG_Z);
  },
  labelText: ({ milk }) => labelValue(fracOf(milk.silo.levelL, milk.silo.capacityL) * 100, 0, '%'),
};

const separator: HallMachine = {
  id: 'scm-separator',
  stage: 17,
  label: 'Separator',
  labelAnchorM: [at.SEPARATOR.xM, 2.0, at.SEPARATOR.zM],
  draw(m) {
    const { xM, zM, lengthM, depthM } = at.SEPARATOR;
    m.box('steelDark', [xM, 0.08, zM], [lengthM, 0.16, depthM]);
    m.part('cylLo', 'paint', [xM - 0.28, 0.46, zM], [0.32, 0.6, 0.32]);
    m.part('cyl', 'steel', [xM - 0.28, 0.94, zM], [0.46, 0.38, 0.46]);
    m.part('coneUp', 'steel', [xM - 0.28, 1.28, zM], [0.46, 0.3, 0.46]);
    m.part('cylLo', 'steel', [xM - 0.28, 1.52, zM], [0.1, 0.2, 0.1]);
    m.part('cylLo', 'paint', [xM + 0.36, 0.5, zM + 0.1], [0.2, 0.62, 0.2], ALONG_X);
    panel(m, xM + 0.42, 1.2, zM - 0.45, 0.5, 0.55, 0.16);
  },
  labelText: ({ milk }) => t`${labelValue(milk.fatPct, 2, '%')} fat`,
};

const milkTank: HallMachine = {
  id: 'scm-milk-tank',
  stage: 17,
  label: 'Standardized milk',
  labelAnchorM: [at.MILK_TANK.xM, at.vesselTopM(at.MILK_TANK) + 0.45, at.MILK_TANK.zM],
  draw(m) {
    vessel(m, at.MILK_TANK, 'steel', 4);
    m.part('cylLo', 'paint', [at.MILK_TANK.xM + 0.15, 0.24, at.MILK_TANK.zM], [0.14, 0.4, 0.14], ALONG_X);
  },
  labelText: ({ milk }) => labelValue(milk.milkKgPerH, 0, 'kg/h'),
};

const sugarSilo: HallMachine = {
  id: 'scm-sugar-silo',
  stage: 17,
  label: 'Sugar silo',
  labelAnchorM: [at.SUGAR_SILO.xM, at.vesselTopM(at.SUGAR_SILO) + 1.0, at.SUGAR_SILO.zM],
  draw(m) {
    const v = at.SUGAR_SILO;
    vessel(m, v, 'sheet', 6);
    gauge(m, v);
    const topM = at.vesselTopM(v);
    // The dust filter, and the line a tanker blows the sugar up.
    m.part('cylLo', 'steelDark', [v.xM + 0.7, topM + 0.25, v.zM - 0.3], [0.34, 0.7, 0.34]);
    m.tube('steelDark', [v.xM - 1.2, 0.6, v.zM + 1.45], [v.xM - 1.2, topM - 0.1, v.zM + 1.45], 0.06);
    m.tube('steelDark', [v.xM - 1.2, topM - 0.1, v.zM + 1.45], [v.xM - 0.5, topM, v.zM + 0.5], 0.06);
    m.box('paint', [v.xM, 0.52, v.zM], [0.55, 0.34, 0.55]);
  },
  labelText: ({ sugar }) => labelValue(fracOf(sugar.silo.levelKg, sugar.silo.capacityKg) * 100, 0, '%'),
};

const syrupTank: HallMachine = {
  id: 'scm-syrup-tank',
  stage: 17,
  label: 'Sugar syrup',
  labelAnchorM: [at.SYRUP_TANK.xM, at.vesselTopM(at.SYRUP_TANK) + 1.0, at.SYRUP_TANK.zM],
  draw(m) {
    const v = at.SYRUP_TANK;
    vessel(m, v, 'steel', 4);
    // The steam jacket's bands.
    for (const frac of [0.3, 0.55, 0.8]) m.part('ring', 'steelDark', [v.xM, v.legsM + v.bodyM * frac, v.zM], [v.radiusM, 0.6, v.radiusM]);
    agitatorDrive(m, v.xM + 0.3, at.vesselTopM(v), v.zM + 0.2, 0.16);
  },
  labelText: ({ sugar }) => `${labelValue(sugar.syrupPct, 0, '%')} · ${labelValue(sugar.syrupC, 0, '°C')}`,
};

/* stage 18 */

/** The forewarmer's three rows of tubes, in the order the milk goes through them. */
export const FOREWARMER_ROWS_M = [0.5, 1.0, 1.5] as const;
const forewarmer: HallMachine = {
  id: 'scm-forewarmer',
  stage: 18,
  label: 'Forewarmer',
  labelAnchorM: [at.FOREWARMER.xM, at.FOREWARMER.heightM + 0.4, at.FOREWARMER.zM],
  draw(m) {
    const { xM, zM, lengthM, depthM, heightM } = at.FOREWARMER;
    frame(m, 'steelDark', xM, zM, lengthM, depthM, heightM, 0.08);
    for (const yM of FOREWARMER_ROWS_M) {
      for (const dz of [-0.17, 0.17]) m.part('cylLo', 'steel', [xM, yM, zM + dz], [0.13, lengthM - 0.36, 0.13], ALONG_X);
      for (const side of [-1, 1]) m.box('steelDark', [xM + side * (lengthM / 2 - 0.14), yM, zM], [0.12, 0.3, 0.62]);
    }
    // Its steam valve.
    m.part('cylLo', 'paint', [xM - 0.7, heightM + 0.12, zM], [0.12, 0.24, 0.12]);
  },
  labelText: ({ evaporator }) => (evaporator.forewarmC > 0 ? `${labelValue(evaporator.forewarmC, 0, '°C')} · ${labelValue(evaporator.forewarmHoldS, 0, 's')}` : ''),
};

const evaporator: HallMachine = {
  id: 'scm-evaporator',
  stage: 18,
  label: 'Falling-film evaporator',
  labelAnchorM: [at.EVAPORATOR.effectsXM[1], at.EVAPORATOR.calandria.toM + 0.9, at.EVAPORATOR.zM],
  draw(m) {
    const { effectsXM, zM, calandria: c, separator: s, condenser, platformsM } = at.EVAPORATOR;
    const sepZM = zM + s.dzM;
    const ductTopM = 7.55;
    effectsXM.forEach((xM, i) => {
      // The calandria: its tubes stand inside it, the milk falling down them in a film.
      m.legs([xM, zM], 0.34, c.fromM, 3, 0.05);
      m.part('coneDown', 'steel', [xM, c.fromM - 0.15, zM], [c.radiusM, 0.3, c.radiusM]);
      m.part('cyl', 'steel', [xM, (c.fromM + c.toM) / 2, zM], [c.radiusM, c.toM - c.fromM, c.radiusM]);
      m.part('dome', 'steel', [xM, c.toM, zM], [c.radiusM, 0.3, c.radiusM]);
      for (const yM of [c.fromM + 0.1, 4.7, c.toM - 0.06]) m.part('ring', 'steelDark', [xM, yM, zM], [c.radiusM, 1.2, c.radiusM]);
      // Its separator, where the vapour leaves the milk, and the duct between them.
      m.legs([xM, sepZM], 0.38, s.fromM + 0.2, 3, 0.04);
      m.part('coneDown', 'steel', [xM, s.fromM + 0.2, sepZM], [s.radiusM, 0.4, s.radiusM]);
      m.part('cyl', 'steel', [xM, s.fromM + 0.4 + (s.bodyM - 0.4) / 2, sepZM], [s.radiusM, s.bodyM - 0.4, s.radiusM]);
      m.part('dome', 'steel', [xM, s.fromM + s.bodyM, sepZM], [s.radiusM, 0.28, s.radiusM]);
      m.tube('steel', [xM, 1.35, zM + 0.3], [xM, 1.95, sepZM - 0.4], 0.17);
      // The vapour of one effect heats the next; the last one's goes to the condenser.
      const next = effectsXM[i + 1];
      const upToM = next === undefined ? condenser.toM - 0.35 : ductTopM;
      m.tube('steel', [xM, s.fromM + s.bodyM + 0.2, sepZM], [xM, upToM, sepZM], 0.16);
      m.part('sphere', 'steel', [xM, upToM, sepZM], [0.17, 0.17, 0.17]);
      m.tube('steel', [xM, upToM, sepZM], next === undefined ? [condenser.xM, upToM, condenser.zM + 0.2] : [next, upToM, zM + 0.3], 0.16);
    });
    // The thermocompressor: live steam draws part of the first effect's vapour back to its own shell.
    const first = effectsXM[0];
    m.tube('steel', [first, 6.2, sepZM - 0.05], [first - 0.62, 7.0, zM + 0.75], 0.1);
    m.tube('steel', [first - 0.62, 6.4, zM + 0.75], [first - 0.62, 7.7, zM + 0.75], 0.12);
    m.tube('steel', [first - 0.62, 7.7, zM + 0.75], [first - 0.1, 7.85, zM + 0.3], 0.1);
    m.part('cylLo', 'paint', [first - 0.62, 7.85, zM + 0.75], [0.14, 0.22, 0.14]);

    // The frame, its two gangways with their rails, and the ladder up its west end.
    const westM = first - 0.95;
    const eastM = effectsXM[2] + 0.95;
    const midM = (westM + eastM) / 2;
    const backZM = zM - 0.8;
    const frontZM = zM + 0.72;
    for (const xM of [westM, (first + effectsXM[1]) / 2, (effectsXM[1] + effectsXM[2]) / 2, eastM]) {
      for (const postZM of [backZM, frontZM]) m.box('steelDark', [xM, 4.0, postZM], [0.11, 8.0, 0.11]);
    }
    for (const yM of platformsM) {
      m.box('steelDark', [midM, yM, (backZM + frontZM) / 2], [eastM - westM, 0.07, frontZM - backZM]);
      for (const railM of [0.55, 1.05]) {
        for (const railZM of [backZM, frontZM]) m.tube('safety', [westM, yM + railM, railZM], [eastM, yM + railM, railZM], 0.025);
        m.tube('safety', [eastM, yM + railM, backZM], [eastM, yM + railM, frontZM], 0.025);
      }
    }
    ladder(m, westM - 0.12, zM, -QUARTER, 0, platformsM[1] + 1.0);

    // The condenser, on its own posts, with its cooling water and the vacuum pump under it.
    m.legs([condenser.xM, condenser.zM], 0.3, condenser.fromM, 3, 0.05);
    m.part('coneDown', 'steel', [condenser.xM, condenser.fromM - 0.12, condenser.zM], [condenser.radiusM, 0.26, condenser.radiusM]);
    m.part('cyl', 'steel', [condenser.xM, (condenser.fromM + condenser.toM) / 2, condenser.zM], [condenser.radiusM, condenser.toM - condenser.fromM, condenser.radiusM]);
    m.part('dome', 'steel', [condenser.xM, condenser.toM, condenser.zM], [condenser.radiusM, 0.25, condenser.radiusM]);
    for (const yM of [condenser.fromM + 0.1, condenser.toM - 0.1]) m.part('ring', 'steelDark', [condenser.xM, yM, condenser.zM], [condenser.radiusM, 1, condenser.radiusM]);
    m.tube('paint', [condenser.xM + 0.42, 0.2, condenser.zM - 0.2], [condenser.xM + 0.42, 4.1, condenser.zM - 0.2], 0.07);
    m.tube('paint', [condenser.xM + 0.42, 4.1, condenser.zM - 0.2], [condenser.xM + 0.1, 4.1, condenser.zM - 0.1], 0.07);
    m.box('steelDark', [condenser.xM - 0.1, 0.1, condenser.zM + 0.85], [0.95, 0.2, 0.5]);
    m.part('cylLo', 'paint', [condenser.xM + 0.12, 0.42, condenser.zM + 0.85], [0.2, 0.44, 0.2], ALONG_X);
    m.part('cylLo', 'steelDark', [condenser.xM - 0.32, 0.42, condenser.zM + 0.85], [0.17, 0.2, 0.17], ALONG_X);
  },
  labelText: evaporatorText,
};

const densityMeter: HallMachine = {
  id: 'scm-density-meter',
  stage: 18,
  label: 'Density meter',
  labelAnchorM: [at.DENSITY_METER[0], 1.35, at.DENSITY_METER[2]],
  draw(m) {
    const [xM, yM, zM] = at.DENSITY_METER;
    m.box('steelDark', [xM, 0.2, zM], [0.08, 0.4, 0.08]);
    m.part('cylLo', 'steel', [xM, yM, zM], [0.13, 0.34, 0.13], ALONG_Z);
    m.box('paint', [xM, yM + 0.24, zM], [0.26, 0.24, 0.22]);
  },
  labelText: ({ evaporator: e }) => (e.sugarRatioPct > 0 ? t`${labelValue(e.sugarRatioPct, 1, '%')} sugar in water` : ''),
};

/* stage 19 */

const flashCooler: HallMachine = {
  id: 'scm-flash-cooler',
  stage: 19,
  label: 'Flash cooler',
  labelAnchorM: [at.FLASH_COOLER.xM, at.vesselTopM(at.FLASH_COOLER) + 0.75, at.FLASH_COOLER.zM],
  draw(m) {
    const v = at.FLASH_COOLER;
    vessel(m, v, 'steel', 4);
    m.part('cylLo', 'steelDark', [v.xM, v.legsM + v.coneM + 1.35, v.zM + v.radiusM], [0.2, 0.08, 0.2], ALONG_Z);
    m.part('cylLo', 'steel', [v.xM, at.vesselTopM(v), v.zM], [0.14, 0.3, 0.14]);
    m.part('cylLo', 'paint', [v.xM - 0.1, 0.3, v.zM + 0.1], [0.15, 0.5, 0.15], ALONG_X);
  },
  labelText: ({ cooling }) => (cooling.flowKgPerH > 0 ? labelValue(cooling.outletC, 0, '°C') : ''),
};

const seedDoser: HallMachine = {
  id: 'scm-seed-doser',
  stage: 19,
  label: 'Lactose seed',
  labelAnchorM: [at.SEED_DOSER.xM, 1.75, at.SEED_DOSER.zM],
  draw(m) {
    const { xM, zM, radiusM } = at.SEED_DOSER;
    m.legs([xM, zM], radiusM * 0.8, 0.75, 3, 0.03);
    m.part('coneDown', 'steel', [xM, 0.6, zM], [radiusM, 0.3, radiusM]);
    m.part('cyl', 'steel', [xM, 1.0, zM], [radiusM, 0.5, radiusM]);
    m.part('cylLo', 'milk', [xM, 1.256, zM], [radiusM * 0.86, 0.02, radiusM * 0.86]);
    m.part('cylLo', 'paint', [xM + 0.12, 0.28, zM], [0.12, 0.36, 0.12], ALONG_X);
  },
  labelText: ({ cooling }) => (cooling.flowKgPerH > 0 ? labelValue(cooling.seedPct, 2, '%') : ''),
};

/* stage 20 */

/** A crystallizing tank's panel on its top: a post at its front left, with two bars, how full it is and how far it has crystallized. */
export const TANK_PANEL = { dxM: -0.62, dzM: 0.72, upM: 0.72, widthM: 0.66, heightM: 0.86 } as const;
const crystallizers = at.CRYSTALLIZERS.map(
  (v, i): HallMachine => ({
    id: `scm-tank-${i + 1}`,
    stage: 20,
    label: `Crystallizer ${i + 1}`,
    labelAnchorM: [v.xM, at.vesselTopM(v) + 1.55, v.zM],
    draw(m) {
      vessel(m, v, 'steel', 5);
      const topM = at.vesselTopM(v);
      // The cooling jacket's bands, the agitator's drive and the manway.
      for (const frac of [0.28, 0.5, 0.72]) m.part('ring', 'steelDark', [v.xM, v.legsM + v.coneM + v.bodyM * frac, v.zM], [v.radiusM, 0.55, v.radiusM]);
      agitatorDrive(m, v.xM + 0.1, topM, v.zM - 0.1, 0.27);
      m.part('cylLo', 'steelDark', [v.xM + 0.8, topM - 0.06, v.zM + 0.35], [0.24, 0.12, 0.24]);
      panel(m, v.xM + TANK_PANEL.dxM, topM + TANK_PANEL.upM, v.zM + TANK_PANEL.dzM, TANK_PANEL.widthM, TANK_PANEL.heightM, topM - 0.16);
    },
    labelText: ({ tanks }) => (tanks[i] ? tankText(tanks[i]) : ''),
    labelRing: ({ tanks }) => (tanks[i] ? crystalRing(tanks[i]) : null),
  }),
);

/* stage 21 */

const canConveyors: HallMachine = {
  id: 'scm-can-conveyors',
  stage: 21,
  label: 'Can conveyors',
  labelAnchorM: [at.CROSS_X_M, at.BELT_Y_M + 0.55, 28.6],
  draw(m) {
    const inXM = at.CROSS_X_M + at.CORNER_RADIUS_M;
    const widthM = 0.12;
    belt(m, [inXM, at.EMPTY_Z_M], [at.DEPALLETIZER.xM - at.DEPALLETIZER.lengthM / 2 + 0.02, at.EMPTY_Z_M], at.BELT_Y_M, widthM);
    belt(m, [at.CROSS_X_M, at.EMPTY_Z_M + at.CORNER_RADIUS_M], [at.CROSS_X_M, at.LINE_Z_M - at.CORNER_RADIUS_M], at.BELT_Y_M, widthM);
    belt(m, [inXM, at.LINE_Z_M], [at.BELT_END_X_M, at.LINE_Z_M], at.BELT_Y_M, widthM);
    for (const zM of [at.EMPTY_Z_M + at.CORNER_RADIUS_M, at.LINE_Z_M - at.CORNER_RADIUS_M]) {
      m.part('cyl', 'steelDark', [inXM, at.BELT_Y_M - 0.03, zM], [at.CORNER_RADIUS_M + 0.07, 0.06, at.CORNER_RADIUS_M + 0.07]);
      m.part('cylLo', 'steelDark', [inXM, (at.BELT_Y_M - 0.06) / 2, zM], [0.07, at.BELT_Y_M - 0.06, 0.07]);
    }
    // The timing screw's core: its flights go with the cans (canLine.ts).
    const wormToM = at.FILLER.xM - at.FILLER.starDxM;
    m.tube('steelDark', [at.WORM_FROM_X_M - 0.05, at.BELT_Y_M + 0.045, at.LINE_Z_M + 0.085], [wormToM - 0.1, at.BELT_Y_M + 0.045, at.LINE_Z_M + 0.085], 0.018);
  },
  labelText: ({ canning }) => t`${labelValue(canning.cansMade, 0, '')} cans made`,
};

const depalletizer: HallMachine = {
  id: 'scm-depalletizer',
  stage: 21,
  label: 'Can depalletizer',
  // At its front edge, as the sterilizer's: from the overview a lamp further back lands on the packaging hall's name.
  labelAnchorM: [at.DEPALLETIZER.xM, at.DEPALLETIZER.heightM + 0.4, at.DEPALLETIZER.zM + at.DEPALLETIZER.depthM / 2],
  draw(m) {
    const { xM, zM, lengthM, depthM, heightM } = at.DEPALLETIZER;
    frame(m, 'paint', xM, zM, lengthM, depthM, heightM, 0.12);
    // The beam the magnet's carriage runs along.
    m.box('steelDark', [xM, heightM - 0.16, zM], [lengthM - 0.24, 0.1, 0.16]);
    m.box('steelDark', [at.CAN_TABLE.xM, at.BELT_Y_M - 0.03, zM], [at.CAN_TABLE.lengthM, 0.06, at.CAN_TABLE.widthM]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box('steelDark', [at.CAN_TABLE.xM + sx * 0.5, (at.BELT_Y_M - 0.06) / 2, zM + sz * 0.45], [0.06, at.BELT_Y_M - 0.06, 0.06]);
    for (const side of [-1, 1]) m.box('steel', [at.CAN_TABLE.xM, at.BELT_Y_M + 0.05, zM + (side * at.CAN_TABLE.widthM) / 2], [at.CAN_TABLE.lengthM, 0.1, 0.03]);
    // The hood over the table's west end, where the mass of cans is drawn out into a single file.
    m.box('steel', [at.CAN_TABLE.xM - at.CAN_TABLE.lengthM / 2 - 0.02, at.BELT_Y_M + 0.1, zM], [0.14, 0.12, at.CAN_TABLE.widthM + 0.03]);
    // The pallet the empty cans came on.
    m.box('wood', [at.CAN_STACK.xM, 0.07, zM], [at.CAN_STACK.lengthM, 0.14, at.CAN_STACK.widthM]);
    for (const yM of [0.6, 1.15]) m.tube('safety', [xM - lengthM / 2 + 0.06, yM, zM + depthM / 2 - 0.06], [xM + lengthM / 2 - 0.06, yM, zM + depthM / 2 - 0.06], 0.025);
  },
  labelText: (scm) => t`${labelValue(scm.canning.supply.cansPct, 0, '%')} cans`,
};

const canSterilizer: HallMachine = {
  id: 'scm-can-sterilizer',
  stage: 21,
  label: 'Can sterilizer',
  labelAnchorM: [at.CAN_STERILIZER.xM, at.CAN_STERILIZER.heightM + 0.75, at.CAN_STERILIZER.zM + at.CAN_STERILIZER.depthM / 2],
  draw(m) {
    const { xM, zM, lengthM, depthM, heightM } = at.CAN_STERILIZER;
    const fromM = 0.72;
    m.box('steel', [xM, (fromM + heightM) / 2, zM], [lengthM, heightM - fromM, depthM]);
    for (const side of [-1, 1]) {
      m.box('dark', [xM + side * (lengthM / 2 + 0.005), at.BELT_Y_M + 0.09, zM], [0.02, 0.24, 0.24]);
      for (const sz of [-1, 1]) m.box('steelDark', [xM + side * (lengthM / 2 - 0.15), fromM / 2, zM + sz * (depthM / 2 - 0.08)], [0.08, fromM, 0.08]);
      m.part('cylLo', 'steel', [xM + side * 1.1, heightM + 0.2, zM], [0.12, 0.4, 0.12]);
    }
    m.tube('paint', [xM - lengthM / 2 + 0.2, heightM + 0.06, zM - 0.25], [xM + lengthM / 2 - 0.2, heightM + 0.06, zM - 0.25], 0.06);
    for (const dx of [-0.9, 0, 0.9]) m.box('steelDark', [xM + dx, 1.25, zM + depthM / 2 + 0.01], [0.7, 0.62, 0.03]);
  },
  labelText: ({ canning }) => (canning.state === 'running' ? tr('steam on') : ''),
};

/** A star wheel's plate and hub, over the belt's height; its fingers go round with the cans (canLine.ts). */
export const STAR_FINGER_M = { lengthM: 0.1, heightM: 0.03, upM: 0.04 } as const;
function starWheel(m: Parts, xM: number, zM: number, pitchRadiusM: number): void {
  const plateM = pitchRadiusM - 0.02;
  m.part('cyl', 'steelDark', [xM, at.BELT_Y_M - 0.03, zM], [plateM, 0.06, plateM]);
  const hubM = pitchRadiusM - STAR_FINGER_M.lengthM + 0.02;
  m.part('cylLo', 'steel', [xM, at.BELT_Y_M + STAR_FINGER_M.upM, zM], [hubM, STAR_FINGER_M.heightM, hubM]);
  m.part('cylLo', 'steelDark', [xM, at.BELT_Y_M + STAR_FINGER_M.upM + 0.03, zM], [0.035, 0.05, 0.035]);
}

/** The Elmar's bowl, its barrels under it, and where its piston rods end (canLine.ts moves the barrels and the rods). */
export const FILLER_HEIGHTS_M = { nozzle: 1.075, plate: 1.2, barrelFrom: 1.225, barrelTo: 1.55, cam: 1.82, bowlTop: 2.16 } as const;
const filler: HallMachine = {
  id: 'scm-filler',
  stage: 21,
  label: 'Elmar piston filler',
  labelAnchorM: [at.FILLER.xM, 3.35, at.FILLER.zM],
  draw(m) {
    const { xM, zM, radiusM, starRadiusM, starDxM, starDzM } = at.FILLER;
    const h = FILLER_HEIGHTS_M;
    const plateM = at.BELT_Y_M - 0.03;
    m.box('steel', [xM, 0.5, zM - 0.06], [1.42, 0.72, 1.06]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.part('cylLo', 'steelDark', [xM + sx * 0.6, 0.07, zM - 0.06 + sz * 0.42], [0.05, 0.14, 0.05]);
    m.box('steel', [xM, plateM - 0.03, zM - 0.02], [1.5, 0.05, 1.12]);
    m.part('cyl', 'steelDark', [xM, plateM, zM], [radiusM + 0.07, 0.06, radiusM + 0.07]);
    for (const side of [-1, 1]) starWheel(m, xM + side * starDxM, zM + starDzM, starRadiusM);
    // The column, the plate that carries the barrels and their nozzles, and the bowl over them, open on top.
    m.part('cylLo', 'steel', [xM, 1.08, zM], [0.12, 0.3, 0.12]);
    m.part('cyl', 'steel', [xM, h.plate, zM], [radiusM + 0.06, 0.05, radiusM + 0.06]);
    m.part('coneDown', 'steel', [xM, 1.42, zM], [0.26, 0.3, 0.26]);
    m.part('cyl', 'steel', [xM, (1.57 + h.bowlTop) / 2, zM], [0.26, h.bowlTop - 1.57, 0.26]);
    m.part('ring', 'steelDark', [xM, h.bowlTop, zM], [0.26, 0.5, 0.26]);
    m.part('cyl', 'milk', [xM, h.bowlTop + 0.004, zM], [0.235, 0.01, 0.235]);
    m.part('ring', 'steelDark', [xM, h.cam, zM], [radiusM, 0.6, radiusM]);
    // The guard round it: posts and rails, open to the south.
    const west = xM - 0.72;
    const east = xM + 0.72;
    const back = zM - 0.56;
    const front = zM + 0.42;
    for (const gx of [west, east]) for (const gz of [back, front]) m.box('steelDark', [gx, 1.5, gz], [0.05, 1.18, 0.05]);
    for (const yM of [1.45, 2.05]) {
      m.tube('safety', [west, yM, back], [east, yM, back], 0.018);
      for (const gx of [west, east]) m.tube('safety', [gx, yM, back], [gx, yM, front], 0.018);
    }
    // Its drive, and the panel its rate and stroke are set on.
    m.part('cylLo', 'paint', [xM + 0.3, 0.42, zM - 0.72], [0.15, 0.5, 0.15], ALONG_X);
    panel(m, xM - 0.98, 1.4, zM - 0.55, 0.42, 0.55);
  },
  labelText: (scm) => canningText(scm, labelValue(scm.canning.cansPerH, 0, 'cans/h')),
};

/** Where the Angelus's chucks and rolls work: over a can the lifter has raised (canLine.ts). */
export const SEAMER_HEIGHTS_M = { lift: 0.035, turretFrom: 1.4, turretTo: 1.72 } as const;
/** Its stack light: a post at its back, three lamps. */
export const STACK_LIGHT: PointM = [at.SEAMER.xM + 0.42, 2.3, at.SEAMER.zM - 0.5];
const seamer: HallMachine = {
  id: 'scm-seamer',
  stage: 21,
  label: 'Angelus seamer',
  labelAnchorM: [at.SEAMER.xM, 2.95, at.SEAMER.zM],
  draw(m) {
    const { xM, zM, radiusM, starRadiusM, starDxM, starDzM } = at.SEAMER;
    const h = SEAMER_HEIGHTS_M;
    const plateM = at.BELT_Y_M - 0.03;
    m.box('casting', [xM, 0.46, zM - 0.17], [1.16, 0.8, 0.94]);
    m.box('steelDark', [xM, 0.05, zM - 0.17], [1.24, 0.1, 0.98]);
    m.box('steel', [xM, plateM - 0.03, zM - 0.14], [1.2, 0.05, 1.02]);
    m.part('cyl', 'steelDark', [xM, plateM, zM], [radiusM + 0.07, 0.06, radiusM + 0.07]);
    for (const side of [-1, 1]) starWheel(m, xM + side * starDxM, zM + starDzM, starRadiusM);
    // The column at its back, which carries the head: the turret with the six chucks and their rolls, and its gearing.
    m.box('casting', [xM, 1.42, zM - 0.5], [0.46, 1.0, 0.24]);
    m.box('casting', [xM, 1.86, zM - 0.26], [0.42, 0.24, 0.72]);
    m.part('cylLo', 'steel', [xM, 1.15, zM], [0.07, 0.5, 0.07]);
    m.part('cyl', 'casting', [xM, (h.turretFrom + h.turretTo) / 2, zM], [radiusM + 0.09, h.turretTo - h.turretFrom, radiusM + 0.09]);
    m.part('cyl', 'steelDark', [xM, h.turretFrom, zM], [radiusM + 0.1, 0.04, radiusM + 0.1]);
    m.part('coneUp', 'casting', [xM, h.turretTo + 0.06, zM], [radiusM + 0.09, 0.12, radiusM + 0.09]);
    m.part('cylLo', 'paint', [xM, 2.16, zM - 0.36], [0.15, 0.36, 0.15]);
    // The handwheel, the panel and the stack light's post.
    m.part('ring', 'steel', [xM + 0.64, 0.7, zM - 0.1], [0.14, 0.5, 0.14], ALONG_X);
    m.box('dark', [xM - 0.42, 1.42, zM - 0.52], [0.34, 0.46, 0.09]);
    m.box('steelDark', [xM - 0.42, 1.05, zM - 0.52], [0.06, 0.3, 0.06]);
    m.part('cylLo', 'steelDark', [STACK_LIGHT[0], (0.9 + STACK_LIGHT[1]) / 2, STACK_LIGHT[2]], [0.018, STACK_LIGHT[1] - 0.9, 0.018]);
  },
  labelText: (scm) => canningText(scm, labelValue(scm.canning.seamer.rpm, 0, 'rpm')),
};

const checkweigher: HallMachine = {
  id: 'scm-checkweigher',
  stage: 21,
  label: 'Checkweigher',
  labelAnchorM: [at.CHECKWEIGHER.xM, 2.05, at.CHECKWEIGHER.zM],
  draw(m) {
    const { xM, zM, lengthM } = at.CHECKWEIGHER;
    m.box('steel', [xM, 0.44, zM - 0.02], [lengthM - 0.1, 0.72, 0.34]);
    m.box('dark', [xM, at.BELT_Y_M - 0.004, zM], [0.42, 0.012, 0.15]);
    m.box('steelDark', [xM, 1.15, zM - 0.24], [0.06, 0.7, 0.06]);
    m.box('dark', [xM, 1.52, zM - 0.22], [0.46, 0.3, 0.09]);
    // The pusher that takes a can off the belt.
    m.box('steelDark', [at.REJECT_X_M, at.BELT_Y_M + 0.02, zM - 0.27], [0.12, 0.14, 0.24]);
    m.box('steelDark', [at.REJECT_X_M, 0.47, zM - 0.27], [0.06, 0.88, 0.06]);
  },
  labelText: ({ canning }) => (canning.filler.lastFillG === null ? '' : labelValue(canning.filler.lastFillG, 1, 'g')),
};

const rejectBin: HallMachine = {
  id: 'scm-reject-bin',
  stage: 21,
  label: 'Reject bin',
  labelAnchorM: [at.REJECT_BIN.xM, 1.0, at.REJECT_BIN.zM],
  draw(m) {
    const { xM, zM, sizeM, heightM } = at.REJECT_BIN;
    m.box('steelDark', [xM, 0.05, zM], [sizeM, 0.06, sizeM]);
    for (const side of [-1, 1]) {
      m.box('safety', [xM + (side * sizeM) / 2, heightM / 2, zM], [0.03, heightM, sizeM]);
      m.box('safety', [xM, heightM / 2, zM + (side * sizeM) / 2], [sizeM, heightM, 0.03]);
    }
  },
  labelText: (scm) => labelValue(rejectedCans(scm), 0, 'cans'),
};

/** The labeller's two reels: the labels, and the backing they come off. */
export const LABEL_REELS = { labels: { dxM: -0.28, radiusM: 0.21 }, backing: { dxM: 0.3, radiusM: 0.13 }, dzM: -0.36, yM: 1.08 } as const;
const labeller: HallMachine = {
  id: 'scm-labeller',
  stage: 21,
  label: 'Labeller',
  labelAnchorM: [at.LABELLER.xM, 1.95, at.LABELLER.zM],
  draw(m) {
    const { xM, zM, lengthM } = at.LABELLER;
    m.box('steel', [xM, 0.46, zM - 0.38], [lengthM, 0.86, 0.56]);
    m.box('steelDark', [xM, 0.92, zM - 0.38], [lengthM, 0.06, 0.58]);
    m.part('cylLo', 'rubber', [xM, at.BELT_Y_M + 0.06, zM - 0.11], [0.05, 0.12, 0.05]);
    // The pad the cans roll along, which smooths the label round them.
    m.box('rubber', [xM + 0.12, at.BELT_Y_M + 0.05, zM + 0.075], [0.6, 0.08, 0.03]);
    m.box('steelDark', [xM + 0.12, at.BELT_Y_M + 0.05, zM + 0.1], [0.64, 0.12, 0.03]);
    m.box('steelDark', [xM, 1.2, zM - 0.6], [0.06, 0.6, 0.06]);
    m.box('dark', [xM, 1.52, zM - 0.58], [0.4, 0.28, 0.09]);
  },
  labelText: ({ canning }) => canning.currentBatch?.code ?? '',
};

/** The seam bench's screen: a bar for each seaming head's overlap (canLine.ts). */
export const SEAM_SCREEN = { xM: at.SEAM_BENCH.xM + 0.36, yM: 1.36, zM: at.SEAM_BENCH.zM - 0.18, widthM: 0.96, heightM: 0.6 } as const;
const seamBench: HallMachine = {
  id: 'scm-seam-bench',
  stage: 21,
  label: 'Seam bench',
  labelAnchorM: [at.SEAM_BENCH.xM, 2.0, at.SEAM_BENCH.zM],
  draw(m) {
    const { xM, zM, lengthM, depthM, topM } = at.SEAM_BENCH;
    m.box('steel', [xM, topM - 0.03, zM], [lengthM, 0.06, depthM]);
    m.box('steelDark', [xM, 0.3, zM], [lengthM - 0.16, 0.04, depthM - 0.12]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box('steelDark', [xM + sx * (lengthM / 2 - 0.05), topM / 2, zM + sz * (depthM / 2 - 0.05)], [0.05, topM, 0.05]);
    m.box('steelDark', [SEAM_SCREEN.xM, 0.99, SEAM_SCREEN.zM], [0.1, 0.18, 0.08]);
    m.box('dark', [SEAM_SCREEN.xM, SEAM_SCREEN.yM, SEAM_SCREEN.zM], [SEAM_SCREEN.widthM + 0.08, SEAM_SCREEN.heightM + 0.08, 0.06]);
    // The saw that cuts a seam open, and the camera that measures it.
    m.box('paint', [xM - 0.55, topM + 0.14, zM - 0.05], [0.4, 0.28, 0.36]);
    m.part('cylLo', 'steel', [xM - 0.55, topM + 0.36, zM + 0.02], [0.09, 0.03, 0.09], ALONG_X);
    m.part('cylLo', 'steelDark', [xM - 0.16, topM + 0.16, zM + 0.1], [0.05, 0.32, 0.05]);
    // The cans cut open for the last teardown.
    for (let i = 0; i < at.SEAMER.heads; i++) m.part('cylLo', 'steel', [xM + 0.02 + i * 0.13, topM + 0.03, zM + 0.22], [at.CAN_M.radiusM, 0.06, at.CAN_M.radiusM]);
  },
  labelText(scm) {
    const overlap = labelValue(leastOverlapPct(scm), 0, '%');
    return overlap && t`${overlap} overlap`;
  },
};

/** The lids' magazines, side by side, and the chute that slides them to the seamer. */
export const LID_STACKS = { dxM: [-0.36, -0.12, 0.12, 0.36], fromM: 0.72, heightM: 0.72 } as const;
export const LID_CHUTE = { from: [at.LID_SUPPLY.xM - 0.2, 1.5, at.LID_SUPPLY.zM - 0.42], to: [at.SEAMER.xM - at.SEAMER.starDxM + 0.06, 1.12, at.SEAMER.zM + at.SEAMER.starDzM + 0.1] } as const satisfies Record<string, PointM>;
const lidSupply: HallMachine = {
  id: 'scm-lid-supply',
  stage: 21,
  label: 'Lid supply',
  labelAnchorM: [at.LID_SUPPLY.xM, 1.95, at.LID_SUPPLY.zM],
  draw(m) {
    const { xM, zM, lengthM, depthM } = at.LID_SUPPLY;
    m.box('paint', [xM, LID_STACKS.fromM / 2, zM], [lengthM, LID_STACKS.fromM - 0.04, depthM - 0.1]);
    m.box('steelDark', [xM, LID_STACKS.fromM - 0.02, zM], [lengthM, 0.04, depthM]);
    for (const dx of LID_STACKS.dxM) for (const dz of [-0.06, 0.06]) m.part('cyl8', 'steelDark', [xM + dx + dz, LID_STACKS.fromM + LID_STACKS.heightM / 2, zM - 0.055], [0.008, LID_STACKS.heightM, 0.008]);
    m.box('steelDark', [LID_CHUTE.from[0], 1.1, LID_CHUTE.from[2] + 0.06], [0.06, 0.8, 0.06]);
  },
  labelText: (scm) => t`${labelValue(scm.canning.supply.lidsPct, 0, '%')} lids`,
};

/* stage 22 */

const trayPacker: HallMachine = {
  id: 'scm-tray-packer',
  stage: 22,
  label: 'Tray packer',
  labelAnchorM: [at.TRAY_PACKER.xM, 2.2, at.TRAY_PACKER.zM],
  draw(m) {
    const { xM, zM, lengthM, depthM } = at.TRAY_PACKER;
    frame(m, 'paint', xM, zM, lengthM, depthM, 1.8, 0.09);
    // The plate the trays are filled on, up to the palletizer's.
    m.box('steelDark', [xM + 0.225, at.BELT_Y_M - 0.05, zM], [lengthM - 0.45, 0.08, 0.62]);
    for (const sx of [-1, 1]) m.box('steelDark', [xM + 0.2 + sx * 0.55, (at.BELT_Y_M - 0.09) / 2, zM], [0.08, at.BELT_Y_M - 0.09, 0.5]);
    // The magazine of flat trays, and the panel.
    m.box('carton', [xM + 0.25, 1.32, zM - 0.45], [0.5, 0.5, 0.2]);
    m.box('steelDark', [xM + 0.25, 1.04, zM - 0.45], [0.56, 0.05, 0.26]);
    m.box('dark', [xM - 0.55, 1.45, zM + depthM / 2 - 0.02], [0.36, 0.4, 0.07]);
  },
  labelText: ({ store }) => labelValue(store.traysMade, 0, 'trays'),
};

const palletizer: HallMachine = {
  id: 'scm-palletizer',
  stage: 22,
  label: 'Palletizer',
  labelAnchorM: [at.PALLETIZER.xM, at.PALLETIZER.heightM + 0.4, at.PALLETIZER.zM],
  draw(m) {
    const { xM, zM, lengthM, depthM, heightM } = at.PALLETIZER;
    frame(m, 'paint', xM, zM, lengthM, depthM, heightM, 0.12);
    // The plate the gripper takes a tray off.
    m.box('steelDark', [xM - lengthM / 2 + 0.125, at.BELT_Y_M - 0.05, zM], [0.35, 0.08, 0.62]);
    m.box('steelDark', [xM - lengthM / 2 + 0.125, (at.BELT_Y_M - 0.09) / 2, zM], [0.08, at.BELT_Y_M - 0.09, 0.5]);
    rollers(m, xM + 0.12, zM, lengthM - 0.26, 1.1, 'x');
    m.box('dark', [xM + 0.6, 1.4, zM + depthM / 2 + 0.02], [0.4, 0.5, 0.08]);
  },
  labelText: ({ store }) => t`${labelValue(store.openTrays, 0, '')} of ${plantJson.scm.store.traysPerPallet} trays`,
};

const palletConveyor: HallMachine = {
  id: 'scm-pallet-conveyor',
  stage: 22,
  label: 'Pallet conveyor',
  labelAnchorM: [at.INFEED_STATION[0], 1.75, at.STATION_Z_M],
  draw(m) {
    // One roller bed from the palletizer to the crane, and one from the crane to the dock.
    const halfM = at.RACK.depthM / 2;
    rollers(m, at.INFEED_STATION[0], at.STATION_Z_M, 2 * halfM, 1.1, 'x');
    const outWestM = at.OUTFEED_STATION[0] - halfM;
    const outEastM = at.DOCK.wallXM - 0.08;
    rollers(m, (outWestM + outEastM) / 2, at.STATION_Z_M, outEastM - outWestM, 1.1, 'x');
  },
  labelText: ({ store }) => t`${labelValue(store.palletsMade, 0, '')} pallets made`,
};

const rack: HallMachine = {
  id: 'scm-can-rack',
  stage: 22,
  label: 'Can store',
  labelAnchorM: [at.RACK.aisleXM, at.RACK.topM + 0.75, 26.4],
  draw(m) {
    const { rows, aisleXM, depthM, zMaxM, bayM, levelsM, topM } = at.RACK;
    for (const { xM, bays } of rows) {
      const fromZM = at.rowFromZM(bays);
      const postZM = (k: number): number => Math.min(Math.max(fromZM + k * bayM, fromZM + 0.05), zMaxM - 0.05);
      for (const side of [-1, 1]) {
        const faceXM = xM + side * (depthM / 2 - 0.05);
        for (let k = 0; k <= bays; k++) m.box('paint', [faceXM, topM / 2, postZM(k)], [0.1, topM, 0.1]);
        for (const yM of levelsM.slice(1)) m.box('rack', [faceXM, yM - 0.06, (fromZM + zMaxM) / 2], [0.07, 0.12, zMaxM - fromZM]);
      }
      for (const yM of [levelsM[1] - 0.05, levelsM[2] - 0.05, topM - 0.05]) for (const k of [0, bays]) m.box('rack', [xM, yM, postZM(k)], [depthM, 0.07, 0.07]);
    }
    // The crane's rails, on the floor and over the aisle, and what holds the upper one at its two ends.
    const railFromM = at.rowFromZM(rows[1].bays);
    const railToM = at.STATION_Z_M + 0.6;
    m.box('steelDark', [aisleXM, 0.05, (railFromM + railToM) / 2], [0.14, 0.1, railToM - railFromM]);
    m.box('steelDark', [aisleXM, topM + 0.3, (railFromM + railToM) / 2], [0.1, 0.12, railToM - railFromM]);
    m.box('steelDark', [aisleXM, (topM + 0.3) / 2, railFromM + 0.06], [0.12, topM + 0.3, 0.12]);
    m.box('steelDark', [aisleXM, (topM + 0.3) / 2, railToM - 0.04], [0.12, topM + 0.3, 0.12]);
  },
  labelText: ({ store }) => labelValue(store.palletsHeld + store.palletsReleased, 0, 'pallets'),
};

/** The board over the release bench: a lamp for each batch in the store, oldest first (storeMotion.ts). */
export const RELEASE_BOARD = { xM: at.RELEASE_BENCH.xM, yM: 1.62, zM: at.RELEASE_BENCH.zM - 0.28, cols: 6, rows: 4, pitchXM: 0.36, pitchYM: 0.2 } as const;
const releaseBench: HallMachine = {
  id: 'scm-release-bench',
  stage: 22,
  label: 'Release tests',
  labelAnchorM: [at.RELEASE_BENCH.xM, 2.45, at.RELEASE_BENCH.zM],
  draw(m) {
    const { xM, zM, lengthM, depthM } = at.RELEASE_BENCH;
    m.box('steel', [xM, 0.87, zM], [lengthM, 0.06, depthM]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) m.box('steelDark', [xM + sx * (lengthM / 2 - 0.05), 0.42, zM + sz * (depthM / 2 - 0.05)], [0.05, 0.84, 0.05]);
    const b = RELEASE_BOARD;
    m.box('dark', [b.xM, b.yM, b.zM], [b.cols * b.pitchXM + 0.08, b.rows * b.pitchYM + 0.08, 0.05]);
    for (const side of [-1, 1]) m.box('steelDark', [b.xM + side * 0.9, 1.03, b.zM], [0.06, 0.3, 0.05]);
    // The incubator, 25 °C for five days, and the plates read beside it.
    m.box('sheet', [xM - 0.85, 0.42, zM], [0.6, 0.8, 0.62]);
    m.box('dark', [xM - 0.85, 0.46, zM + 0.32], [0.46, 0.6, 0.02]);
    for (let i = 0; i < 5; i++) m.part('cylLo', 'milk', [xM - 0.2 + i * 0.22, 0.915, zM + 0.12], [0.07, 0.025, 0.07]);
  },
  labelText(scm, snapshot) {
    const hours = nextReleaseH(scm, snapshot.timeS);
    return hours === undefined ? '' : t`next in ${labelValue(hours, 0, 'h')}`;
  },
};

const dock: HallMachine = {
  id: 'scm-dock',
  stage: 22,
  label: 'Can dock',
  labelAnchorM: [at.DOCK.wallXM, at.DOCK.doorHeightM + 0.95, at.DOCK.zM],
  draw(m) {
    const { wallXM, zM, levellerM, doorWidthM, doorHeightM } = at.DOCK;
    for (const side of [-1, 1]) m.box('sheet', [wallXM + 0.03, (doorHeightM + 0.35) / 2, zM + side * (doorWidthM / 2 + 0.16)], [0.2, doorHeightM + 0.35, 0.32]);
    m.box('sheet', [wallXM + 0.03, doorHeightM + 0.2, zM], [0.2, 0.4, doorWidthM + 0.64]);
    for (const side of [-1, 1]) m.box('rubber', [wallXM + 0.19, 1.0, zM + side * (doorWidthM / 2 + 0.1)], [0.14, 0.5, 0.2]);
    // The leveller, from the rollers' top up to the trailer's deck.
    const riseM = 1.27 - at.ROLLER_TOP_M;
    m.box('steelDark', [wallXM + levellerM / 2, at.ROLLER_TOP_M + riseM / 2 - 0.04, zM], [Math.hypot(levellerM, riseM), 0.07, 2.0], { rotationRad: [0, 0, Math.atan2(riseM, levellerM)] });
    m.box('steelDark', [wallXM + levellerM - 0.1, 0.55, zM], [0.12, 1.1, 1.8]);
  },
  labelText: truckText,
};

/** Every machine of the line, along the way the milk goes. */
export const MACHINES: readonly HallMachine[] = [
  milkSilo, separator, milkTank, sugarSilo, syrupTank,
  forewarmer, evaporator, densityMeter,
  flashCooler, seedDoser,
  ...crystallizers,
  depalletizer, canSterilizer, canConveyors, filler, seamer, checkweigher, rejectBin, labeller, seamBench, lidSupply,
  trayPacker, palletizer, palletConveyor, rack, releaseBench, dock,
];

/** What joins two machines and belongs to neither: the sugar's screw conveyor, the flash cooler's vapour line, the lids' chute. */
export function drawBetween(m: Parts): void {
  const sugar = at.SUGAR_SILO;
  const syrup = at.SYRUP_TANK;
  m.tube('steelDark', [sugar.xM, 0.5, sugar.zM + 0.3], [sugar.xM, 2.85, syrup.zM - 0.2], 0.11);
  m.tube('steelDark', [sugar.xM, 2.85, syrup.zM - 0.2], [sugar.xM, 2.3, syrup.zM - 0.2], 0.1);
  m.part('cylLo', 'paint', [sugar.xM, 2.98, syrup.zM - 0.1], [0.12, 0.34, 0.12], ALONG_Z);
  const flash = at.FLASH_COOLER;
  const { condenser } = at.EVAPORATOR;
  const topM = at.vesselTopM(flash) + 0.4;
  m.tube('steel', [flash.xM, topM - 0.4, flash.zM], [flash.xM, topM, flash.zM], 0.12);
  m.part('sphere', 'steel', [flash.xM, topM, flash.zM], [0.13, 0.13, 0.13]);
  m.tube('steel', [flash.xM, topM, flash.zM], [condenser.xM, topM + 0.1, condenser.zM + 0.3], 0.12);
  m.tube('steel', LID_CHUTE.from, LID_CHUTE.to, 0.02);
}

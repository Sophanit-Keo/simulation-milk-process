// The process hall in motion (phase 32), stages 17–20: how full the silos and the crystallizing tanks are, what turns
// while the milk runs, and what its temperatures, its solids and its crystals are.
//
// - Stage 17: the silos' gauges; the agitators, the separator's and the pumps' fans.
// - Stage 18: the forewarmer's three rows show the milk's temperatures, 65, 115 and 70 °C; each effect of the evaporator
//   its boiling temperature, and its separator's sight glass how far the milk has thickened, white to cream; the density
//   meter's lamp whether the condensed milk goes forward (green) or round again (amber in a start, red held back).
// - Stage 19: the flash cooler's inlet and outlet temperatures; the doser strokes as it doses the lactose seed.
// - Stage 20: each tank's panel shows how full it is and how far its lactose has crystallized; its agitator turns as long
//   as it holds condensed milk; its lamp is green once it is ready for the filler.
import * as THREE from 'three';
import type { ScmSnapshot } from '../../../contracts';
import plantJson from '../../../data/plant.json';
import { wingTempColor } from '../yogurt/motionParts';
import * as at from './layout';
import { COLORS, clamp01, easeTo, wrap01, type HallMotion, type Lamps } from './look';
import { AGITATOR_GAP_M, FOREWARMER_ROWS_M, gaugeStrip, TANK_PANEL } from './machines';
import type { Movers } from './movers';
import { forwardLamp, fracOf, tankLamp, tankStirs } from './readings';

const SCM = plantJson.scm;
const TURN = 2 * Math.PI;
const AGITATOR_TURNS_PER_S = 0.35;
const FAN_TURNS_PER_S = 1.6;
const DOSES_PER_S = 0.7;
/** At most this much of a turn a frame, so a slow frame never skips one. */
const MAX_TURN_PER_FRAME = 0.2;
const SPIN_EASE_PER_S = 1.5;

/** Everything that turns or strokes, by the machine it belongs to, and whether it runs now. */
const SPINS: readonly { machine: string; turnsPerS: number; runs(scm: ScmSnapshot): boolean }[] = [
  { machine: 'scm-milk-silo', turnsPerS: AGITATOR_TURNS_PER_S, runs: ({ milk }) => milk.silo.levelL > 0 },
  { machine: 'scm-separator', turnsPerS: FAN_TURNS_PER_S, runs: ({ milk }) => milk.milkKgPerH > 0 },
  { machine: 'scm-milk-tank', turnsPerS: FAN_TURNS_PER_S, runs: ({ milk }) => milk.milkKgPerH > 0 },
  { machine: 'scm-syrup-tank', turnsPerS: AGITATOR_TURNS_PER_S * 1.6, runs: ({ sugar }) => sugar.syrupKgPerH > 0 },
  { machine: 'scm-evaporator', turnsPerS: FAN_TURNS_PER_S, runs: ({ evaporator }) => evaporator.mode !== 'standby' && evaporator.mode !== 'cleaning' },
  { machine: 'scm-flash-cooler', turnsPerS: FAN_TURNS_PER_S, runs: ({ cooling }) => cooling.flowKgPerH > 0 },
  { machine: 'scm-seed-doser', turnsPerS: DOSES_PER_S, runs: ({ cooling }) => cooling.flowKgPerH > 0 },
  ...at.CRYSTALLIZERS.map((_, i) => ({ machine: `scm-tank-${i + 1}`, turnsPerS: AGITATOR_TURNS_PER_S, runs: ({ tanks }: ScmSnapshot) => tanks[i] !== undefined && tankStirs(tanks[i]) })),
];

const _matrix = new THREE.Matrix4();
const _position = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const X_AXIS = new THREE.Vector3(1, 0, 0);
const TO_SOUTH = new THREE.Quaternion().setFromAxisAngle(X_AXIS, Math.PI / 2);

export function createProcessMotion(movers: Movers, lamps: Lamps): HallMotion {
  const spins = SPINS.map((spin) => ({ ...spin, turns: 0, rate: 0, running: false }));
  const turnsOf = (machine: string): number => spins.find((spin) => spin.machine === machine)?.turns ?? 0;
  /** What each machine shows, as last drawn. */
  const shown = new Map<string, Record<string, number | string | boolean>>();
  const show = (machine: string, values: Record<string, number | string | boolean>): void => void shown.set(machine, values);

  /** A disc on a south face, a sight glass. */
  const disc = (xM: number, yM: number, zM: number, radiusM: number, color: THREE.Color): void =>
    movers.place('rod', _matrix.compose(_position.set(xM, yM, zM), TO_SOUTH, _scale.set(radiusM, 0.03, radiusM)), color);
  /** A motor's fan on its end, turning about x: two blades. */
  const fan = (machine: string, xM: number, yM: number, zM: number, acrossM: number): void => {
    for (const offset of [0, 0.25]) {
      _quaternion.setFromAxisAngle(X_AXIS, (turnsOf(machine) + offset) * TURN);
      movers.place('box', _matrix.compose(_position.set(xM, yM, zM), _quaternion, _scale.set(0.025, acrossM, acrossM * 0.22)), COLORS.dark);
    }
  };
  /** The shaft's coupling in the gap under an agitator's motor. */
  const coupling = (machine: string, xM: number, topM: number, zM: number, sizeM: number): void =>
    movers.boxTurned(xM, topM + 0.05 + AGITATOR_GAP_M / 2, zM, sizeM, 0.07, sizeM * 0.32, turnsOf(machine) * TURN, COLORS.brass);
  /** A bar risen to `frac` in a level gauge's strip. */
  const level = (v: at.VesselM, frac: number, color: THREE.Color): void => {
    const strip = gaugeStrip(v);
    const heightM = Math.max(0.02, strip.heightM * frac);
    movers.box(strip.xM, strip.fromM + heightM / 2, strip.zM + 0.03, strip.widthM, heightM, 0.05, color);
  };
  /** The pipes' colour of `tempC`, or a dark strip where nothing runs. */
  const tempColor = (tempC: number, runs: boolean): THREE.Color => (runs ? wingTempColor(tempC, _color) : COLORS.off);

  return {
    advance(scm, _snapshot, motionS) {
      for (const spin of spins) {
        spin.running = spin.runs(scm);
        spin.rate = easeTo(spin.rate, spin.running ? 1 : 0, SPIN_EASE_PER_S, motionS);
        if (!spin.running && spin.rate < 0.02) spin.rate = 0;
        spin.turns += Math.min(MAX_TURN_PER_FRAME, spin.turnsPerS * spin.rate * motionS);
      }
    },
    draw(scm) {
      const { milk, sugar, evaporator, cooling, tanks } = scm;
      const turning = (machine: string) => {
        const spin = spins.find((each) => each.machine === machine);
        return { turning: spin?.running ?? false, turns: Math.round((spin?.turns ?? 0) * 1_000) / 1_000 };
      };

      /* stage 17 */
      const milkFrac = fracOf(milk.silo.levelL, milk.silo.capacityL);
      level(at.MILK_SILO, milkFrac, COLORS.milk);
      coupling('scm-milk-silo', at.MILK_SILO.xM, at.vesselTopM(at.MILK_SILO), at.MILK_SILO.zM, 0.2);
      show('scm-milk-silo', { fillFrac: milkFrac, ...turning('scm-milk-silo') });
      fan('scm-separator', at.SEPARATOR.xM + 0.69, 0.5, at.SEPARATOR.zM + 0.1, 0.32);
      show('scm-separator', turning('scm-separator'));
      fan('scm-milk-tank', at.MILK_TANK.xM + 0.37, 0.24, at.MILK_TANK.zM, 0.22);
      show('scm-milk-tank', turning('scm-milk-tank'));
      const sugarFrac = fracOf(sugar.silo.levelKg, sugar.silo.capacityKg);
      level(at.SUGAR_SILO, sugarFrac, COLORS.sugar);
      show('scm-sugar-silo', { fillFrac: sugarFrac });
      coupling('scm-syrup-tank', at.SYRUP_TANK.xM + 0.3, at.vesselTopM(at.SYRUP_TANK), at.SYRUP_TANK.zM + 0.2, 0.16);
      show('scm-syrup-tank', turning('scm-syrup-tank'));

      /* stage 18 */
      const boils = evaporator.effects.some((effect) => effect.solidsPct > 0);
      const f = at.FOREWARMER;
      const heats = evaporator.forewarmC > 0;
      const rowsC = [SCM.forewarm.preheatC, evaporator.forewarmC, SCM.forewarm.toEvaporatorC];
      FOREWARMER_ROWS_M.forEach((yM, i) => movers.box(f.xM, yM, f.zM + 0.31, f.lengthM - 0.42, 0.09, 0.03, tempColor(rowsC[i] ?? 0, heats)));
      show('scm-forewarmer', { heating: heats });
      const { effectsXM, zM, calandria, separator, condenser } = at.EVAPORATOR;
      const effectsShown: string[] = [];
      effectsXM.forEach((xM, i) => {
        const { boilC, solidsPct } = evaporator.effects[i] ?? { boilC: 0, solidsPct: 0 };
        const boiling = solidsPct > 0;
        movers.box(xM, 5.8, zM + calandria.radiusM + 0.01, 0.2, 1.5, 0.05, tempColor(boilC, boiling));
        // Milk is about 12% solids, condensed milk 74%: the glass goes from white to cream between the two.
        const thick = clamp01((solidsPct - 12) / (SCM.evaporator.solidsPct - 12));
        disc(xM, 2.25, zM + separator.dzM + separator.radiusM + 0.01, 0.17, boiling ? _color.lerpColors(COLORS.milk, COLORS.scm, thick) : COLORS.off);
        effectsShown.push(boiling ? `${Math.round(boilC)}` : '-');
      });
      fan('scm-evaporator', condenser.xM + 0.35, 0.42, condenser.zM + 0.85, 0.32);
      const lamp = forwardLamp(evaporator.mode);
      movers.rod(effectsXM[2] + 0.95, 8.12, zM + 0.72, 0.1, 0.18, lamps.color(lamp), lamps.glow(lamp));
      show('scm-evaporator', { ...turning('scm-evaporator'), boiling: boils, effectsC: effectsShown.join(','), lamp });
      const [meterXM, meterYM, meterZM] = at.DENSITY_METER;
      movers.rod(meterXM, meterYM + 0.42, meterZM, 0.07, 0.12, lamps.color(lamp), lamps.glow(lamp));
      show('scm-density-meter', { lamp });

      /* stage 19 */
      const cools = cooling.flowKgPerH > 0;
      const c = at.FLASH_COOLER;
      const glassM = c.legsM + c.coneM + 1.35;
      disc(c.xM, glassM, c.zM + c.radiusM + 0.045, 0.16, cools ? COLORS.scm : COLORS.off);
      const stripZM = c.zM + Math.sqrt(c.radiusM ** 2 - 0.38 ** 2) + 0.03;
      movers.box(c.xM - 0.38, glassM + 0.28, stripZM, 0.14, 0.5, 0.05, tempColor(cooling.inletC, cools));
      movers.box(c.xM - 0.38, glassM - 0.3, stripZM, 0.14, 0.5, 0.05, tempColor(cooling.outletC, cools));
      fan('scm-flash-cooler', c.xM + 0.17, 0.3, c.zM + 0.1, 0.24);
      show('scm-flash-cooler', { ...turning('scm-flash-cooler'), flowing: cools });
      const strokeM = 0.05 * Math.sin(wrap01(turnsOf('scm-seed-doser')) * TURN);
      movers.box(at.SEED_DOSER.xM - 0.14 + strokeM, 0.28, at.SEED_DOSER.zM, 0.2, 0.05, 0.05, COLORS.brass);
      show('scm-seed-doser', { ...turning('scm-seed-doser'), strokeM });

      /* stage 20 */
      at.CRYSTALLIZERS.forEach((v, i) => {
        const tank = tanks[i];
        const machine = `scm-tank-${i + 1}`;
        if (!tank) return;
        const topM = at.vesselTopM(v);
        coupling(machine, v.xM + 0.1, topM, v.zM - 0.1, 0.26);
        const panelXM = v.xM + TANK_PANEL.dxM;
        const panelYM = topM + TANK_PANEL.upM;
        const faceZM = v.zM + TANK_PANEL.dzM + 0.06;
        const fullM = TANK_PANEL.heightM - 0.14;
        const bar = (dxM: number, frac: number, color: THREE.Color): void => {
          movers.box(panelXM + dxM, panelYM, faceZM - 0.01, 0.22, fullM, 0.02, COLORS.off);
          if (frac > 0.004) movers.box(panelXM + dxM, panelYM - fullM / 2 + (fullM * frac) / 2, faceZM, 0.22, fullM * frac, 0.04, color, 0.35);
        };
        const fillFrac = fracOf(tank.levelKg, tank.capacityKg);
        const crystalFrac = tank.levelKg > 0 ? clamp01(tank.crystallizedPct / 100) : 0;
        bar(-0.15, fillFrac, COLORS.scm);
        bar(0.15, crystalFrac, COLORS.crystal);
        const state = tankLamp(tank.state);
        movers.rod(panelXM, panelYM + TANK_PANEL.heightM / 2 + 0.07, v.zM + TANK_PANEL.dzM, 0.08, 0.14, lamps.color(state), lamps.glow(state));
        show(machine, { fillFrac, crystalFrac, lamp: state, ...turning(machine) });
      });
    },
    state: (machine) => shown.get(machine) ?? {},
  };
}

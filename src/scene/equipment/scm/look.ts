// What the condensed milk hall's moving parts share (phase 32): their colours, the lamps' colours in either theme, and
// the way a part eases to where it goes.
import * as THREE from 'three';
import { createLampPalette, type LampPalette } from '../../lamps';
import { LAMP_COLOR_VAR, LAMP_GLOW_HEX, type LampStatus } from '../../theme';
import type { ScmSnapshot, Snapshot } from '../../../contracts';
import type { Movers } from './movers';

const color = (hex: number): THREE.Color => new THREE.Color(hex);

export const COLORS = {
  steel: color(0xb9c4cb),
  steelDark: color(0x66747d),
  paint: color(0x4f7896),
  brass: color(0xc9a24a),
  dark: color(0x2b3238),
  off: color(0x30363c),
  milk: color(0xf4f1e8),
  /** Condensed milk: a little yellower than the milk it is made of. */
  scm: color(0xf0dfb4),
  sugar: color(0xfaf8f0),
  crystal: color(0x9fcdea),
  /** A can's wall, its empty inside, its lid, and the label round it. */
  tin: color(0xc9d2d8),
  empty: color(0x3c454c),
  lid: color(0xe3e9ed),
  label: color(0x2c5a94),
  card: color(0xb98f5e),
  wood: color(0x9a7a52),
  reel: color(0xf7f7f2),
  rubber: color(0x22282d),
  shutter: color(0xb8c1c8),
  curtain: color(0x31708f),
} as const;

/** A lamp's state: lit in the theme's green, amber or red, lit blue for a batch still open, or dark. */
export type LampState = LampStatus | 'open' | 'off';
const OPEN = color(0x4aa3ff);

/** Draws the hall's lamps, screens and gauges: a lit one gives off its colour, a dark one is a part like any other. */
export interface Lamps {
  color(state: LampState): THREE.Color;
  /** The glow that goes with it: 0 for a dark lamp. */
  glow(state: LampState): number;
  applyTheme(): void;
}

export function createLamps(movers: Movers): Lamps {
  const palette: LampPalette<LampStatus> = createLampPalette(LAMP_GLOW_HEX, LAMP_COLOR_VAR);
  return {
    color: (state) => (state === 'off' ? COLORS.off : state === 'open' ? OPEN : palette.color(state)),
    glow: (state) => (state === 'off' ? 0 : movers.lampGlow),
    applyTheme() {
      palette.applyTheme();
      movers.applyTheme(palette.dark);
    },
  };
}

/** One third of the hall's motion: it moves on once a snapshot, and draws what moves into the movers' mesh. */
export interface HallMotion {
  /** `motionS` is animation time (motion.ts): 0 while paused, so everything stands. */
  advance(scm: ScmSnapshot, snapshot: Snapshot, motionS: number): void;
  draw(scm: ScmSnapshot, snapshot: Snapshot): void;
  /** What a machine's parts do now, for its debugState and the tests. */
  state(machine: string): Readonly<Record<string, number | string | boolean>>;
}

/** `value` moved toward `target` at `perS` a second of the gap, over `dtS`. */
export const easeTo = (value: number, target: number, perS: number, dtS: number): number => value + (target - value) * Math.min(1, perS * dtS);

export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
/** Slow at both ends: 0 to 1 over t 0 to 1. */
export const smooth = (t: number): number => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};
/** The part of `value` past its whole number, 0–1, also below 0. */
export const wrap01 = (value: number): number => value - Math.floor(value);

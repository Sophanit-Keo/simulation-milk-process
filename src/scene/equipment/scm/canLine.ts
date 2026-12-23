// The canning hall in motion (phase 32), stage 21: the cans on their way from the depalletizer to the tray (canPath.ts),
// and the machines they pass, all in step, since everything here goes by one count of the cans fed. On animation time a
// can passes as fast as the filler's rate says, 3.5 a second at 12,600 an hour.
//
// - The depalletizer's magnet sets a layer of 200 empty cans on its table each time the last one has gone.
// - The timing screw's flights open the queue out to the pitch of the filler's pockets.
// - The Elmar's 14 pistons go round with the cans: down over the first part of the turn, which pushes 398 g through the
//   nozzle into the can, up again on the way back, which draws the next fill out of the bowl. The stroke is the sim's.
// - Lids slide down their chute onto the cans in the seamer's star wheel; the Angelus's six heads each lift a can to the
//   chuck, press the first seaming roll in and then the second, and set the can down.
// - The checkweigher shows green, and red as a can too light or too heavy goes by, which the pusher knocks into the bin.
// - The labeller wraps each can on its way to the tray packer. The seam bench shows the last teardown, a bar a head.
//
// In a clean the line is emptied from the filler on and the Elmar's barrels are out, to be washed and sterilized
// (D36); after it the cans come through again from the front.
import * as THREE from 'three';
import { hToS } from '../../../contracts';
import plantJson from '../../../data/plant.json';
import { canPlace, CHECK_U, LABEL_U, LID_U, liftFrac, PATH_CANS, pistonDownFrac, pistonFills, REJECT_U, rollFrac, STARTS, STERILIZER_U, WHEEL_DEG, type CanPose } from './canPath';
import * as at from './layout';
import { clamp01, COLORS, easeTo, smooth, wrap01, type HallMotion, type LampState, type Lamps } from './look';
import { FILLER_HEIGHTS_M, LABEL_REELS, LID_CHUTE, LID_STACKS, SEAM_SCREEN, SEAMER_HEIGHTS_M, STACK_LIGHT, STAR_FINGER_M } from './machines';
import type { Movers } from './movers';
import { canningLamp, rejectedCans } from './readings';

const { seam } = plantJson.scm.seamer;
const RAD_PER_DEG = Math.PI / 180;
/** The most the line moves in a frame: under half a pocket, so on a slow frame it never seems to stand or run back. */
export const MAX_CANS_PER_FRAME = 0.42;
/** How fast it comes up to speed and stops. */
const SPEED_EASE_PER_S = 3;
/** A rejected can's way off the belt into the bin. */
const PUSH_S = 0.55;
/** Rejects waiting to reach the pusher; the sim may throw out more than the view shows at high speeds. */
const MAX_FLAGGED = 3;
/** The bin is emptied each time it holds this many. */
const BIN_CANS = 12;
/** The seam bench's bars run from this overlap to this one. */
const BARS_PCT = { from: 40, to: 80 } as const;
/** Lids lie this far apart on their chute. */
const LID_PITCH_M = 0.1;
/** The part of a layer's 200 cans over which the magnet fetches the next, and the point where it lets go of it. */
const FETCH_FRAC = 0.2;
const DROP_FRAC = 0.6;
/** A layer on the depalletizer's table: 14 cans across, and their pitch. */
const TABLE_ROWS = 14;
const TABLE_PITCH_M = 0.0765;
const LAYER_PITCH_M = 0.087;

export interface CanLine extends HallMotion {
  /** Cans that have reached the end of the belt, for the tray packer (storeMotion.ts): a count that only grows. */
  arrived(): number;
}

const _color = new THREE.Color();
const place: CanPose = { xM: 0, zM: 0 };
const onCircle = (centreXM: number, centreZM: number, radiusM: number, deg: number, out: CanPose): CanPose => {
  out.xM = centreXM + radiusM * Math.cos(deg * RAD_PER_DEG);
  out.zM = centreZM + radiusM * Math.sin(deg * RAD_PER_DEG);
  return out;
};

export function createCanLine(movers: Movers, lamps: Lamps): CanLine {
  /**
   * Cans fed: the can `i` places past the start has `u` = i + the count's fraction. The count starts with the magnet
   * back over its stack and a layer on the table.
   */
  let fed = 0.45 * at.CAN_STACK.cansPerLayer;
  let arrivedCans = 0;
  /** Cans a second, easing to the filler's rate. */
  let cansPerS = 0;
  /** How far the first can has come since the last clean; past PATH_CANS the line is full. */
  let frontU = Number.POSITIVE_INFINITY;
  /** The cans, by their number, that the pusher will take or has taken, and the one on its way into the bin. */
  const flagged = new Set<number>();
  const gone = new Set<number>();
  let push: { t: number } | null = null;
  let pushes = 0;
  let lastRejects: number | null = null;
  let lastTeardowns: number | null = null;
  let benchLitS = 0;
  /** What the last frame drew, for debugState. */
  let drawnCans = 0;
  let drawnTable = 0;
  let layersShown = 0;
  let status = { running: false, filling: 0, seaming: 0, verdict: 'off' as LampState, stackLight: 'off' as LampState, bench: 'off' as LampState };

  const idAt = (i: number): number => Math.floor(fed) - i;
  /** Whether the can at `u` is there: a clean empties the line from the filler's infeed star on. */
  const isThere = (u: number): boolean => u < STARTS.fillerIn || u <= frontU;

  return {
    arrived: () => arrivedCans,
    advance(scm, _snapshot, motionS) {
      const { canning } = scm;
      if (canning.state === 'cleaning') {
        frontU = STARTS.fillerIn;
        flagged.clear();
        gone.clear();
        push = null;
      }
      const target = canning.state === 'running' ? canning.cansPerH / hToS(1) : 0;
      cansPerS = easeTo(cansPerS, target, SPEED_EASE_PER_S, motionS);
      if (target === 0 && cansPerS < 0.05) cansPerS = 0;
      const step = Math.min(MAX_CANS_PER_FRAME, cansPerS * motionS);
      fed += step;
      if (frontU < PATH_CANS) frontU += step;
      else arrivedCans += step;

      // A new reject marks the next can to come to the checkweigher.
      const rejects = rejectedCans(scm);
      if (lastRejects !== null && rejects > lastRejects && canning.state === 'running') {
        for (let n = Math.min(rejects - lastRejects, MAX_FLAGGED); n > 0 && flagged.size < MAX_FLAGGED; n--) {
          let i = Math.floor(CHECK_U - wrap01(fed));
          while (flagged.has(idAt(i))) i -= 1;
          if (isThere(i + wrap01(fed))) flagged.add(idAt(i));
        }
      }
      lastRejects = rejects;
      if (push) {
        push.t += motionS / PUSH_S;
        if (push.t >= 1) push = null;
      }
      for (const id of flagged) {
        if (fed - id < REJECT_U || push) continue;
        flagged.delete(id);
        gone.add(id);
        push = { t: 0 };
        pushes += 1;
      }
      for (const id of gone) if (fed - id > PATH_CANS) gone.delete(id);

      const teardowns = canning.seamer.teardowns.passed + canning.seamer.teardowns.failed;
      if (lastTeardowns !== null && teardowns > lastTeardowns) benchLitS = 4;
      lastTeardowns = teardowns;
      benchLitS = Math.max(0, benchLitS - motionS);
    },

    draw(scm) {
      const { canning } = scm;
      const phase = wrap01(fed);
      const cleaning = canning.state === 'cleaning';
      const canM = at.CAN_M;
      const standM = at.BELT_Y_M + canM.heightM / 2;

      /* the cans */
      drawnCans = 0;
      let flaggedNear = false;
      for (let i = 0; i + phase <= PATH_CANS; i++) {
        const u = i + phase;
        if (u >= STERILIZER_U.from && u <= STERILIZER_U.to) continue;
        if (!isThere(u)) break;
        const id = idAt(i);
        if (gone.has(id)) continue;
        if (flagged.has(id) && u >= CHECK_U - 0.5) flaggedNear = true;
        canPlace(u, place);
        const inFiller = u - STARTS.filler;
        const inSeamer = u - STARTS.seamer;
        const wall = u >= LABEL_U ? COLORS.label : COLORS.tin;
        let top: THREE.Color = COLORS.empty;
        if (u >= LID_U) top = COLORS.lid;
        else if (inFiller > 0) top = _color.lerpColors(COLORS.empty, COLORS.scm, u >= STARTS.fillerOut ? 1 : pistonDownFrac((inFiller / (STARTS.fillerOut - STARTS.filler)) * WHEEL_DEG));
        const liftM = inSeamer > 0 && u < STARTS.seamerOut ? SEAMER_HEIGHTS_M.lift * liftFrac((inSeamer / (STARTS.seamerOut - STARTS.seamer)) * WHEEL_DEG) : 0;
        movers.rod(place.xM, standM + liftM, place.zM, canM.radiusM, canM.heightM, wall, 0, top);
        drawnCans += 1;
      }

      /* the depalletizer: the stack, the magnet with its layer, the table's cans */
      const { supply } = canning;
      const cycle = wrap01(fed / at.CAN_STACK.cansPerLayer);
      const stackXM: number = at.CAN_STACK.xM;
      const tableXM: number = at.CAN_TABLE.xM;
      const backZM = at.EMPTY_Z_M;
      layersShown = Math.round(clamp01(supply.cansPct / 100) * at.CAN_STACK.layers);
      for (let layer = 0; layer < layersShown; layer++) {
        movers.box(stackXM, 0.14 + (layer + 0.5) * LAYER_PITCH_M, backZM, at.CAN_STACK.lengthM - 0.04, LAYER_PITCH_M - 0.012, at.CAN_STACK.widthM - 0.04, COLORS.tin, 0, COLORS.empty);
      }
      const stackTopM = 0.14 + layersShown * LAYER_PITCH_M;
      const fetch = cycle / FETCH_FRAC;
      const highM = 0.14 + at.CAN_STACK.layers * LAYER_PITCH_M + 0.02;
      // Down to the stack, up with a layer, across, down to the table; then empty up and back.
      let headXM = stackXM;
      let footM = highM;
      const carries = fetch >= 0.12 && fetch < DROP_FRAC && layersShown > 0;
      if (fetch < 0.12) footM = highM + (stackTopM - LAYER_PITCH_M - highM) * smooth(fetch / 0.12);
      else if (fetch < 0.24) footM = stackTopM - LAYER_PITCH_M + (highM - stackTopM + LAYER_PITCH_M) * smooth((fetch - 0.12) / 0.12);
      else if (fetch < 0.46) headXM = stackXM + (tableXM - stackXM) * smooth((fetch - 0.24) / 0.22);
      else if (fetch < DROP_FRAC) {
        headXM = tableXM;
        footM = highM + (at.BELT_Y_M - highM) * smooth((fetch - 0.46) / (DROP_FRAC - 0.46));
      } else if (fetch < 0.76) {
        headXM = tableXM;
        footM = at.BELT_Y_M + (highM - at.BELT_Y_M) * smooth((fetch - DROP_FRAC) / 0.16);
      } else if (fetch < 1) headXM = tableXM + (stackXM - tableXM) * smooth((fetch - 0.76) / 0.24);
      if (carries) movers.box(headXM, footM + canM.heightM / 2, backZM, at.CAN_STACK.lengthM - 0.06, canM.heightM, at.CAN_STACK.widthM - 0.06, COLORS.tin);
      const headM = footM + canM.heightM + 0.03;
      movers.box(headXM, headM, backZM, at.CAN_STACK.lengthM - 0.1, 0.05, at.CAN_STACK.widthM - 0.1, COLORS.dark);
      const beamM = at.DEPALLETIZER.heightM - 0.1;
      movers.box(headXM, (headM + beamM) / 2, backZM, 0.07, Math.max(0.01, beamM - headM), 0.07, COLORS.steelDark);
      movers.box(headXM, beamM, backZM, 0.34, 0.14, 0.3, COLORS.paint);
      // The table's cans move to its west end as they go, a row across at a time, and the next layer lands as the last has gone.
      const dropAt = FETCH_FRAC * DROP_FRAC;
      const left = at.CAN_STACK.cansPerLayer * (1 - wrap01(cycle - dropAt));
      const cols = left / TABLE_ROWS;
      const westM = tableXM - at.CAN_TABLE.lengthM / 2 + canM.radiusM;
      drawnTable = 0;
      for (let n = 0; n < Math.floor(left); n++) {
        const col = Math.floor(n / TABLE_ROWS);
        const row = n % TABLE_ROWS;
        movers.rod(westM + (col + wrap01(cols)) * TABLE_PITCH_M, standM, backZM + (row - (TABLE_ROWS - 1) / 2) * TABLE_PITCH_M, canM.radiusM, canM.heightM, COLORS.tin, 0, COLORS.empty);
        drawnTable += 1;
      }

      /* the sterilizer's steam: lamps over its three hoods, lit while cans go through */
      const steams = canning.state === 'running';
      for (const dx of [-0.9, 0, 0.9]) {
        movers.box(at.CAN_STERILIZER.xM + dx, 1.64, at.CAN_STERILIZER.zM + at.CAN_STERILIZER.depthM / 2 + 0.02, 0.3, 0.06, 0.03, steams ? lamps.color('warn') : COLORS.off, steams ? movers.lampGlow : 0);
      }

      /* the timing screw's flights, between the cans */
      const wormAtM = at.BELT_Y_M + 0.045;
      for (let i = Math.ceil(STARTS.worm - phase - 0.5); i + phase + 0.5 < STARTS.fillerIn - 0.6; i++) {
        canPlace(i + phase + 0.5, place);
        movers.box(place.xM, wormAtM, at.LINE_Z_M + 0.085, 0.022, 0.085, 0.085, COLORS.steel);
      }

      /* star wheels: a finger between each two pockets */
      const star = (centreXM: number, centreZM: number, pitchRadiusM: number, pockets: number, fromDeg: number, startU: number): void => {
        const offset = wrap01(fed - startU);
        for (let j = 0; j < pockets; j++) {
          const deg = fromDeg - ((offset + j + 0.5) * 360) / pockets;
          onCircle(centreXM, centreZM, pitchRadiusM - STAR_FINGER_M.lengthM / 2, deg, place);
          movers.boxTurned(place.xM, at.BELT_Y_M + STAR_FINGER_M.upM, place.zM, STAR_FINGER_M.lengthM, STAR_FINGER_M.heightM, 0.04, -deg * RAD_PER_DEG, COLORS.steel);
        }
      };
      const F = at.FILLER;
      const S = at.SEAMER;
      star(F.xM - F.starDxM, F.zM + F.starDzM, F.starRadiusM, F.starPockets, 90, STARTS.fillerIn);
      star(F.xM + F.starDxM, F.zM + F.starDzM, F.starRadiusM, F.starPockets, 225, STARTS.fillerOut);
      star(S.xM - S.starDxM, S.zM + S.starDzM, S.starRadiusM, S.starPockets, 90, STARTS.seamerIn);
      star(S.xM + S.starDxM, S.zM + S.starDzM, S.starRadiusM, S.starPockets, 225, STARTS.seamerOut);

      /* the Elmar: its barrels, pistons and nozzles, out for washing in a clean */
      const h = FILLER_HEIGHTS_M;
      const strokeM = canning.filler.strokeMm / 1_000;
      const fillerOffset = wrap01(fed - STARTS.filler);
      let filling = 0;
      if (!cleaning) {
        for (let j = 0; j < F.pistons; j++) {
          const deg = ((fillerOffset + j) * 360) / F.pistons;
          onCircle(F.xM, F.zM, F.radiusM, 135 + deg, place);
          const { xM, zM } = place;
          const down = pistonDownFrac(deg);
          movers.rod(xM, (h.barrelFrom + h.barrelTo) / 2, zM, 0.047, h.barrelTo - h.barrelFrom, COLORS.steel, 0, COLORS.steelDark);
          movers.rod(xM, (h.nozzle + h.plate) / 2, zM, 0.018, h.plate - h.nozzle, COLORS.steelDark);
          const rodTopM = h.barrelTo + 0.05 + strokeM * (1 - down);
          movers.rod(xM, (h.barrelTo + rodTopM) / 2, zM, 0.013, rodTopM - h.barrelTo, COLORS.steel);
          movers.rod(xM, rodTopM + 0.015, zM, 0.028, 0.03, COLORS.brass);
          // The milk between the nozzle and the can under it.
          if (pistonFills(deg) && cansPerS > 0 && isThere(STARTS.filler + fillerOffset + j)) {
            const surfaceM = at.BELT_Y_M + 0.004 + (canM.heightM - 0.008) * down;
            movers.rod(xM, (surfaceM + h.nozzle) / 2, zM, 0.011, h.nozzle - surfaceM, COLORS.scm);
            filling += 1;
          }
        }
      }

      /* the Angelus: six heads, each a lifter, a chuck and the two seaming rolls */
      const seamerOffset = wrap01(fed - STARTS.seamer);
      const chuckM = at.BELT_Y_M + canM.heightM + SEAMER_HEIGHTS_M.lift;
      let seaming = 0;
      for (let j = 0; j < S.heads; j++) {
        const deg = ((seamerOffset + j) * 360) / S.heads;
        const headDeg = 135 + deg;
        onCircle(S.xM, S.zM, S.radiusM, headDeg, place);
        const { xM, zM } = place;
        const liftM = Math.max(0.004, SEAMER_HEIGHTS_M.lift * liftFrac(deg));
        movers.rod(xM, at.BELT_Y_M + liftM / 2, zM, 0.03, liftM, COLORS.steelDark);
        movers.rod(xM, chuckM + 0.018, zM, 0.034, 0.032, COLORS.steel);
        movers.rod(xM, (chuckM + 0.034 + SEAMER_HEIGHTS_M.turretFrom) / 2, zM, 0.015, SEAMER_HEIGHTS_M.turretFrom - chuckM - 0.034, COLORS.steelDark);
        for (const operation of ['first', 'second'] as const) {
          const inFrac = rollFrac(deg, operation);
          if (inFrac > 0.9) seaming += 1;
          const side = operation === 'first' ? 1 : -1;
          const offM = canM.radiusM + 0.027 + 0.024 * (1 - inFrac);
          const rad = (headDeg + side * 90) * RAD_PER_DEG;
          const rollXM = xM + offM * Math.cos(rad);
          const rollZM = zM + offM * Math.sin(rad);
          movers.rod(rollXM, chuckM, rollZM, 0.026, 0.022, operation === 'first' ? COLORS.paint : COLORS.brass);
          movers.rod(rollXM, (chuckM + 0.011 + SEAMER_HEIGHTS_M.turretFrom) / 2, rollZM, 0.008, SEAMER_HEIGHTS_M.turretFrom - chuckM - 0.011, COLORS.steelDark);
        }
      }

      /* the lids: four magazines and the chute */
      const lidsFrac = clamp01(supply.lidsPct / 100);
      LID_STACKS.dxM.forEach((dx, i) => {
        const tallM = LID_STACKS.heightM * clamp01(lidsFrac * LID_STACKS.dxM.length - i);
        if (tallM > 0.005) movers.rod(at.LID_SUPPLY.xM + dx, LID_STACKS.fromM + tallM / 2, at.LID_SUPPLY.zM, 0.04, tallM, COLORS.lid);
      });
      const [fromXM, fromYM, fromZM] = LID_CHUTE.from;
      const [toXM, toYM, toZM] = LID_CHUTE.to;
      const chuteM = Math.hypot(toXM - fromXM, toYM - fromYM, toZM - fromZM);
      const onChute = lidsFrac > 0 ? Math.floor(chuteM / LID_PITCH_M) : 0;
      for (let i = 0; i < onChute; i++) {
        const t = ((i + phase) * LID_PITCH_M) / chuteM;
        movers.rod(fromXM + (toXM - fromXM) * t, fromYM + (toYM - fromYM) * t + 0.03, fromZM + (toZM - fromZM) * t, 0.04, 0.01, COLORS.lid);
      }

      /* the stack light, green at the bottom */
      const state = canningLamp(canning.state);
      (['ok', 'warn', 'bad'] as const).forEach((lamp, i) => {
        const lit: LampState = lamp === state ? lamp : 'off';
        movers.rod(STACK_LIGHT[0], STACK_LIGHT[1] + 0.05 + i * 0.1, STACK_LIGHT[2], 0.04, 0.09, lamps.color(lit), lamps.glow(lit));
      });

      /* the checkweigher's display, its pusher, and the can on its way into the bin */
      const rejecting = push !== null || flaggedNear;
      const verdict: LampState = canning.state !== 'running' ? 'off' : rejecting ? 'bad' : 'ok';
      movers.box(at.CHECKWEIGHER.xM, 1.52, at.LINE_Z_M - 0.168, 0.36, 0.2, 0.02, lamps.color(verdict), lamps.glow(verdict) * 0.8);
      const reachM = push ? 0.16 * Math.sin(Math.PI * clamp01(push.t * 1.6)) : 0;
      movers.box(at.REJECT_X_M, standM, at.LINE_Z_M - 0.13 + reachM / 2, 0.05, 0.05, 0.05 + reachM, COLORS.brass);
      if (push) {
        const t = clamp01(push.t);
        movers.rod(at.REJECT_X_M, standM - 0.75 * t * t, at.LINE_Z_M + (at.REJECT_BIN.zM - at.LINE_Z_M) * Math.min(1, t * 1.25), canM.radiusM, canM.heightM, COLORS.tin, 0, COLORS.lid);
      }
      const rejects = rejectedCans(scm);
      const inBin = rejects === 0 ? 0 : ((rejects - 1) % BIN_CANS) + 1 - (push ? 1 : 0);
      for (let i = 0; i < inBin; i++) {
        movers.rod(at.REJECT_BIN.xM + ((i % 4) - 1.5) * 0.095, 0.12 + 0.13 * Math.floor(i / 8), at.REJECT_BIN.zM + ((Math.floor(i / 4) % 2) - 0.5) * 0.14, canM.radiusM, canM.heightM, COLORS.tin, 0, COLORS.lid);
      }

      /* the labeller's reels, a label's length of backing a can */
      const { labels, backing, dzM, yM } = LABEL_REELS;
      const labelM = 2 * Math.PI * canM.radiusM;
      for (const reel of [labels, backing]) {
        const xM = at.LABELLER.xM + reel.dxM;
        const zM = at.LABELLER.zM + dzM;
        const yaw = (fed * labelM) / reel.radiusM;
        movers.rod(xM, yM, zM, reel.radiusM, 0.1, reel === labels ? COLORS.label : COLORS.reel, 0, COLORS.reel);
        movers.boxTurned(xM, yM + 0.052, zM, reel.radiusM * 1.5, 0.012, 0.035, yaw, COLORS.steelDark);
        movers.rod(xM, yM + 0.06, zM, 0.03, 0.04, COLORS.dark);
      }

      /* the seam bench: a bar for each head's overlap, over or under the line at the least it may be */
      const { seams, ok } = canning.seamer;
      const s = SEAM_SCREEN;
      const heightOf = (pct: number): number => s.heightM * clamp01((pct - BARS_PCT.from) / (BARS_PCT.to - BARS_PCT.from));
      const baseM = s.yM - s.heightM / 2;
      const limitM = heightOf(seam.minOverlapPct);
      seams.forEach((each, i) => {
        const tallM = Math.max(0.01, heightOf(each.overlapPct));
        const fails = each.overlapPct < seam.minOverlapPct || each.tightnessPct < seam.minTightnessPct;
        const lamp: LampState = fails ? 'bad' : 'ok';
        movers.box(s.xM + ((i + 0.5) / seams.length - 0.5) * s.widthM, baseM + tallM / 2, s.zM + 0.036, (s.widthM / seams.length) * 0.62, tallM, 0.02, lamps.color(lamp), lamps.glow(lamp) * 0.8);
      });
      movers.box(s.xM, baseM + limitM, s.zM + 0.05, s.widthM, 0.012, 0.012, COLORS.reel, 0.9);
      const bench: LampState = !ok ? 'bad' : benchLitS > 0 ? 'ok' : 'off';
      movers.rod(s.xM + s.widthM / 2 - 0.05, s.yM + s.heightM / 2 + 0.09, s.zM, 0.045, 0.09, lamps.color(bench), lamps.glow(bench));

      status = { running: canning.state === 'running', filling, seaming, verdict, stackLight: state, bench };
    },

    state(machine): Readonly<Record<string, number | string | boolean>> {
      const cans = { cans: drawnCans, fed: Math.round(fed * 1_000) / 1_000, cansPerS: Math.round(cansPerS * 1_000) / 1_000 };
      switch (machine) {
        case 'scm-can-conveyors':
          return { ...cans, full: frontU >= PATH_CANS };
        case 'scm-depalletizer':
          return { layers: layersShown, onTable: drawnTable };
        case 'scm-filler':
          return { ...cans, running: status.running, filling: status.filling, dismantled: frontU <= STARTS.fillerIn };
        case 'scm-seamer':
          return { running: status.running, seaming: status.seaming, stackLight: status.stackLight };
        case 'scm-checkweigher':
          return { verdict: status.verdict, pushes, pushing: push !== null };
        case 'scm-seam-bench':
          return { lamp: status.bench };
        default:
          return {};
      }
    },
  };
}

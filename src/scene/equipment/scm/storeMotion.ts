// The can store in motion (phase 32), stage 22: the cans go six by four onto trays, the trays eight a layer onto the open
// pallet, the finished pallet on rollers to the crane, which puts it in the rack, and the released ones out again to the
// truck at the dock.
//
// - The tray packer fills a tray with the cans that come off the belt; each full one slides on to the palletizer, whose
//   gripper sets it on the pallet, at the place the sim's count of trays gives it.
// - The rack's 36 places stand for the store's 800 positions, so each is a truckload, 22 pallets: amber while its batch
//   is on hold, in two shades so that one shift's can be told from the next, green once released, blue while its batch
//   is still being filled. The oldest stand nearest the dock.
// - The board over the release bench has a lamp for each batch in the store, in the same colours.
// - The crane carries the pallet the palletizer has finished, and each one the truck takes (crane.ts); the truck is
//   canTruck.ts's.
import * as THREE from 'three';
import type { ScmBatchState, ScmStoreSnapshot } from '../../../contracts';
import plantJson from '../../../data/plant.json';
import { motionRate } from '../../motion';
import { shownPallets } from '../yogurt/coldChainScene';
import { createCanTruck, drawPallet } from './canTruck';
import type { CanLine } from './canLine';
import { createCrane } from './crane';
import * as at from './layout';
import { clamp01, COLORS, easeTo, smooth, wrap01, type HallMotion, type LampState, type Lamps } from './look';
import { RELEASE_BOARD } from './machines';
import type { Movers } from './movers';

const STORE = plantJson.scm.store;
const LAYER_TRAYS = at.CAN_PALLET_M.layerCols * at.CAN_PALLET_M.layerRows;
/** A finished pallet's way from the palletizer to the crane, on animation time, and the next one's empty base after it. */
const ROLL_OUT_S = 3.5;
const NEXT_BASE_FRAC = 0.8;
/** A pallet's way from the crane over the leveller to its place in the trailer. */
const ROLL_IN_S = 4;
/** How many the way out takes at a time; past it a pallet goes on board unseen. */
const MAX_ROLLING = 2;
const TRAYS_ON_WAY_FRAC = 0.42;

/** The rack's places, the ones nearest the dock first: two pallets a bay, three levels, in either row. */
export const RACK_PLACES: readonly (readonly [xM: number, yM: number, zM: number])[] = (() => {
  const { rows, zMaxM, bayM, levelsM } = at.RACK;
  const places: [number, number, number][] = [];
  for (let half = 0; half < 2 * Math.max(...rows.map((row) => row.bays)); half++) {
    const zM = zMaxM - Math.floor(half / 2) * bayM - (half % 2 === 0 ? 0.56 : 1.6);
    for (const yM of levelsM) for (const { xM, bays } of rows) if (half < 2 * bays) places.push([xM, yM, zM]);
  }
  return places;
})();

/** A batch's colour in the rack: by its state, and two shades of amber so that neighbours on hold differ. */
const BATCH_COLORS: Readonly<Record<ScmBatchState, readonly THREE.Color[]>> = {
  open: [new THREE.Color(0x7d9fc4)],
  hold: [new THREE.Color(0xdba63c), new THREE.Color(0xc48a24)],
  released: [new THREE.Color(0x58b080)],
};
const BATCH_LAMP: Readonly<Record<ScmBatchState, LampState>> = { open: 'open', hold: 'warn', released: 'ok' };

/** Which of the store's batches each shown place holds, oldest first: the batches' shares of the places. */
export function placeBatches(store: Pick<ScmStoreSnapshot, 'batches' | 'positions'>, places: number): number[] {
  const total = store.batches.reduce((sum, batch) => sum + batch.pallets, 0);
  const shown = shownPallets(total, store.positions, places);
  const out: number[] = [];
  let batch = 0;
  let through = store.batches[0]?.pallets ?? 0;
  for (let place = 0; place < shown; place++) {
    const pallet = ((place + 0.5) / shown) * total;
    while (pallet > through && batch < store.batches.length - 1) through += store.batches[++batch].pallets;
    out.push(batch);
  }
  return out;
}

export function createStoreMotion(movers: Movers, lamps: Lamps, canLine: CanLine): HallMotion {
  const crane = createCrane();
  const truck = createCanTruck();
  /** A finished pallet on its way from the palletizer to the crane's station, and one waiting there. */
  let rollOut: number | null = null;
  let waiting = false;
  /** Pallets on their way from the crane into the trailer, by how far they have come. */
  const rollIn: { t: number }[] = [];
  let lastMade: number | null = null;
  let lastLoaded: { id: number; pallets: number } | null = null;
  let fetched = 0;
  let doorFrac = 0;
  let places: number[] = [];
  let shownTrays = 0;
  let onBoard = 0;
  const gripper: { xM: number; zM: number } = { xM: at.PALLETIZER.xM - 1.0, zM: at.PALLETIZER.zM };
  const slot = new THREE.Vector3();

  /** Where tray `n` of the open pallet stands on it. */
  const trayPlace = (n: number): readonly [xM: number, yM: number, zM: number] => {
    const layer = Math.floor(n / LAYER_TRAYS);
    const inLayer = n % LAYER_TRAYS;
    const col = inLayer % at.CAN_PALLET_M.layerCols;
    const row = Math.floor(inLayer / at.CAN_PALLET_M.layerCols);
    return [
      at.PALLETIZER.xM + (col - (at.CAN_PALLET_M.layerCols - 1) / 2) * at.TRAY_M.widthM,
      at.ROLLER_TOP_M + at.CAN_PALLET_M.baseM + (layer + 0.5) * at.TRAY_M.heightM,
      at.PALLETIZER.zM + (row - (at.CAN_PALLET_M.layerRows - 1) / 2) * at.TRAY_M.lengthM,
    ];
  };
  /** A tray of cans: `turned` when its long side lies along z, as on the pallet. */
  const drawTray = (xM: number, yM: number, zM: number, turned: boolean): void => {
    const { lengthM, widthM, heightM } = at.TRAY_M;
    const sx = turned ? widthM : lengthM;
    const sz = turned ? lengthM : widthM;
    movers.box(xM, yM - heightM / 2 + 0.014, zM, sx, 0.028, sz, COLORS.card);
    movers.box(xM, yM + 0.012, zM, sx - 0.012, heightM - 0.03, sz - 0.012, COLORS.label, 0, COLORS.lid);
  };

  return {
    advance({ store }, snapshot, motionS) {
      /* the pallets the sim makes */
      if (lastMade !== null && store.palletsMade > lastMade && rollOut === null && !waiting) rollOut = 0;
      lastMade = store.palletsMade;
      if (rollOut !== null) {
        rollOut += motionS / ROLL_OUT_S;
        if (rollOut >= 1) {
          rollOut = null;
          waiting = true;
        }
      }
      places = placeBatches(store, RACK_PLACES.length);
      if (waiting && crane.jobs('store') === 0) {
        // Into the last place the newest batch stands in: the ones before it are older.
        const last = Math.max(0, places.length - 1);
        crane.give({ kind: 'store', from: at.INFEED_STATION, to: RACK_PLACES[last], tag: places[last] ?? 0 });
      }

      /* the truck, and the pallets the sim loads onto it */
      truck.advance(store, { timeS: snapshot.timeS, speed: snapshot.speed, rate: motionRate(snapshot.speed) }, motionS);
      const now = store.truck;
      if (now?.state === 'loading' && truck.phase === 'docked') {
        const before = lastLoaded?.id === now.id ? lastLoaded.pallets : now.pallets;
        const released = places.filter((batch) => store.batches[batch]?.state === 'released').length;
        for (let n = before; n < now.pallets; n++) {
          if (crane.jobs() + rollIn.length >= MAX_ROLLING) break;
          const from = RACK_PLACES[(fetched * 5) % Math.max(1, Math.min(released, 12))];
          if (crane.give({ kind: 'fetch', from, to: at.OUTFEED_STATION, tag: 0 })) fetched += 1;
        }
        lastLoaded = { id: now.id, pallets: now.pallets };
      } else if (!now) lastLoaded = null;

      crane.advance(motionS, (job) => {
        if (job.kind === 'fetch') rollIn.push({ t: 0 });
      });
      if (crane.job?.kind === 'store' && crane.carrying) waiting = false;
      if (truck.phase !== 'docked') rollIn.length = 0;
      for (const pallet of rollIn) pallet.t += motionS / ROLL_IN_S;
      while (rollIn[0] && rollIn[0].t >= 1) rollIn.shift();
      doorFrac = easeTo(doorFrac, truck.phase === 'docked' ? 1 : 0, 2, motionS);
    },

    draw({ store }) {
      const { heightM: canHeightM, radiusM } = at.CAN_M;
      const P = at.PALLETIZER;

      /* the tray packer: the tray being filled, and the full one on its way */
      const arrived = canLine.arrived();
      const inTray = Math.floor(arrived) % STORE.cansPerTray;
      const trayXM = at.BELT_END_X_M + 0.32;
      const { lengthM, widthM, heightM, alongCans, acrossCans } = at.TRAY_M;
      const cans = (xM: number, yM: number, zM: number, count: number): void => {
        movers.box(xM, yM + 0.012, zM, lengthM, 0.024, widthM, COLORS.card);
        for (let n = 0; n < count; n++) {
          // Filled from its far end, four abreast.
          const col = alongCans - 1 - Math.floor(n / acrossCans);
          movers.rod(xM + (col - (alongCans - 1) / 2) * 2 * radiusM, yM + 0.024 + canHeightM / 2, zM + ((n % acrossCans) - (acrossCans - 1) / 2) * 2 * radiusM, radiusM, canHeightM, COLORS.label, 0, COLORS.lid);
        }
      };
      cans(trayXM, at.BELT_Y_M, at.LINE_Z_M, inTray);
      const way = wrap01(arrived / STORE.cansPerTray);
      const pickXM = P.xM - P.lengthM / 2 - 0.05;
      const next = store.openTrays % STORE.traysPerPallet;
      const [toXM, toYM, toZM] = trayPlace(next);
      const highM = at.ROLLER_TOP_M + at.CAN_PALLET_M.baseM + at.CAN_PALLET_M.loadM + 0.35;
      const hasTray = arrived >= STORE.cansPerTray;
      let gripM = highM;
      if (way < TRAYS_ON_WAY_FRAC) {
        // Along the plate to the palletizer.
        if (hasTray) cans(trayXM + 0.5 + (pickXM - trayXM - 0.5) * smooth(way / TRAYS_ON_WAY_FRAC), at.BELT_Y_M, at.LINE_Z_M, STORE.cansPerTray);
        gripper.xM = toXM + (pickXM - toXM) * smooth(way / TRAYS_ON_WAY_FRAC);
        gripper.zM = toZM + (at.LINE_Z_M - toZM) * smooth(way / TRAYS_ON_WAY_FRAC);
      } else {
        // Up, across to its place on the pallet, and down.
        const t = (way - TRAYS_ON_WAY_FRAC) / (1 - TRAYS_ON_WAY_FRAC);
        const up = smooth(t / 0.3);
        const across = smooth((t - 0.25) / 0.45);
        const down = smooth((t - 0.68) / 0.27);
        gripper.xM = pickXM + (toXM - pickXM) * across;
        gripper.zM = at.LINE_Z_M + (toZM - at.LINE_Z_M) * across;
        const liftedM = at.BELT_Y_M + 0.05 + (highM - at.BELT_Y_M) * up;
        const trayYM = down > 0 ? liftedM + (toYM - liftedM) * down : liftedM;
        gripM = trayYM + 0.12;
        if (hasTray) drawTray(gripper.xM, trayYM, gripper.zM, across > 0.5);
      }
      movers.box(gripper.xM, gripM, gripper.zM, 0.4, 0.05, 0.4, COLORS.steelDark);
      movers.box(gripper.xM, (gripM + P.heightM) / 2, gripper.zM, 0.07, Math.max(0.02, P.heightM - gripM), 0.07, COLORS.steel);
      movers.box(gripper.xM, P.heightM - 0.02, P.zM, 0.22, 0.14, P.depthM - 0.1, COLORS.paint);

      /* the open pallet, a layer a box, and the finished one on its way to the crane */
      shownTrays = store.openTrays;
      const baseHere = rollOut === null || rollOut > NEXT_BASE_FRAC;
      if (baseHere) {
        const { lengthM: palletM, widthM: palletWidthM, baseM } = at.CAN_PALLET_M;
        movers.box(P.xM, at.ROLLER_TOP_M + baseM / 2, P.zM, palletM, baseM, palletWidthM, COLORS.wood);
        const layers = Math.floor(shownTrays / LAYER_TRAYS);
        for (let layer = 0; layer < layers; layer++) {
          const yM = at.ROLLER_TOP_M + baseM + (layer + 0.5) * heightM;
          movers.box(P.xM, yM - heightM / 2 + 0.014, P.zM, 4 * widthM, 0.028, 2 * lengthM, COLORS.card);
          movers.box(P.xM, yM + 0.012, P.zM, 4 * widthM - 0.014, heightM - 0.03, 2 * lengthM - 0.014, COLORS.label, 0, COLORS.lid);
        }
        for (let n = layers * LAYER_TRAYS; n < shownTrays; n++) {
          const [xM, yM, zM] = trayPlace(n);
          drawTray(xM, yM, zM, true);
        }
      }
      if (rollOut !== null) {
        drawPallet(movers, P.xM + (at.INFEED_STATION[0] - P.xM) * smooth(rollOut), at.ROLLER_TOP_M, at.STATION_Z_M, COLORS.label);
      } else if (waiting) drawPallet(movers, ...at.INFEED_STATION, COLORS.label);

      /* the rack */
      const shades = new Map<number, THREE.Color>();
      let held = 0;
      store.batches.forEach((batch, i) => {
        const colors = BATCH_COLORS[batch.state];
        shades.set(i, colors[batch.state === 'hold' ? held++ % colors.length : 0]);
      });
      places.forEach((batch, i) => {
        const [xM, yM, zM] = RACK_PLACES[i];
        drawPallet(movers, xM, yM, zM, shades.get(batch) ?? COLORS.label);
      });

      /* the crane: its base on the floor rail, its mast, its carriage and forks, and the pallet on them */
      const { aisleXM, topM } = at.RACK;
      const mastZM = crane.zM - 0.68;
      movers.box(aisleXM, 0.2, crane.zM - 0.1, 0.34, 0.2, 1.7, COLORS.paint);
      movers.box(aisleXM, (0.3 + topM + 0.24) / 2, mastZM, 0.22, topM - 0.06, 0.18, COLORS.steelDark);
      movers.box(aisleXM, crane.yM - 0.08, crane.zM - 0.05, 0.62, 0.1, 1.12, COLORS.brass);
      movers.box(aisleXM, crane.yM + 0.3, mastZM + 0.13, 0.5, 0.7, 0.06, COLORS.paint);
      for (const side of [-1, 1]) movers.box(aisleXM + crane.reachM * 0.62, crane.yM - 0.02, crane.zM + side * 0.24, 1.05 + Math.abs(crane.reachM) * 0.5, 0.035, 0.12, COLORS.steel);
      if (crane.carrying && crane.job) drawPallet(movers, aisleXM + crane.reachM, crane.yM, crane.zM, crane.job.kind === 'fetch' ? BATCH_COLORS.released[0] : COLORS.label, 0.02);

      /* the dock and its truck */
      const { wallXM, zM: dockZM, doorWidthM, doorHeightM, levellerM } = at.DOCK;
      const hangM = Math.max(0.14, doorHeightM * (1 - doorFrac));
      movers.box(wallXM + 0.03, doorHeightM - hangM / 2, dockZM, 0.07, hangM, doorWidthM, COLORS.shutter);
      const dockLamp: LampState = truck.phase === 'docked' ? 'bad' : 'ok';
      movers.box(wallXM + 0.03, doorHeightM + 0.52, dockZM + 1.2, 0.18, 0.2, 0.18, lamps.color(dockLamp), lamps.glow(dockLamp));
      const onWay = crane.jobs('fetch') + rollIn.length;
      onBoard = Math.max(0, truck.pallets - (truck.phase === 'docked' ? onWay : 0));
      truck.draw(movers, onBoard);
      const [outXM, outYM] = at.OUTFEED_STATION;
      rollIn.forEach((pallet, i) => {
        // Over the rollers, up the leveller, along the deck to its place.
        truck.slotM(onBoard + i, slot);
        const xM = outXM + (slot.x - outXM) * smooth(pallet.t);
        const rise = clamp01((xM - wallXM) / levellerM);
        const aside = clamp01((xM - at.TRUCK_TAIL_X_M - 0.6) / 1.2);
        drawPallet(movers, xM, outYM + (slot.y - outYM) * rise, dockZM + (slot.z - dockZM) * aside, BATCH_COLORS.released[0]);
      });

      /* the release board: a lamp a batch, oldest first */
      const b = RELEASE_BOARD;
      const lampCount = b.cols * b.rows;
      store.batches.slice(-lampCount).forEach((batch, i) => {
        const lamp = BATCH_LAMP[batch.state];
        movers.box(b.xM + ((i % b.cols) - (b.cols - 1) / 2) * b.pitchXM, b.yM + ((b.rows - 1) / 2 - Math.floor(i / b.cols)) * b.pitchYM, b.zM + 0.035, b.pitchXM - 0.09, b.pitchYM - 0.08, 0.02, lamps.color(lamp), lamps.glow(lamp) * 0.8);
      });
    },

    state(machine): Readonly<Record<string, number | string | boolean>> {
      switch (machine) {
        case 'scm-tray-packer':
          return { cansInTray: Math.floor(canLine.arrived()) % STORE.cansPerTray };
        case 'scm-palletizer':
          return { trays: shownTrays, rollingOut: rollOut !== null };
        case 'scm-pallet-conveyor':
          return { rollingOut: rollOut !== null, waiting, rollingIn: rollIn.length };
        case 'scm-can-rack':
          return { places: places.length, craneZM: crane.zM, craneYM: crane.yM, craneReachM: crane.reachM, craneJob: crane.job?.kind ?? 'none', carrying: crane.carrying };
        case 'scm-dock':
          return { truck: truck.phase, tailXM: truck.tailXM, openFrac: truck.openFrac, onBoard, doorUpFrac: doorFrac };
        default:
          return {};
      }
    },
  };
}

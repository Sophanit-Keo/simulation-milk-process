// The truck at the can store's dock (phase 32): an articulated one, drawn with the boxes of the reefers' (yogurt/
// reeferTruck.ts) but for the refrigeration unit, since condensed milk travels at room temperature. Its south side is a
// curtain, which opens while it loads, so the 22 pallets can be seen going in.
//
// The dock stands at the row's east end, so the truck backs in along a straight line from beyond the floor's east edge,
// and drives off the way it came. The sim gives it 30 min to back up (`arriving`) and 20 min to load (`loading`): it sets
// off once the animation time left of the 30 min is what its way in takes, so it docks as the sim docks it, and it closes
// up and drives off as the sim sends it away. When the sim outruns it, it moves faster.
import * as THREE from 'three';
import type { ScmStoreSnapshot } from '../../../contracts';
import { FLOOR } from '../../layout';
import { TRAILER, TRUCK_BOXES } from '../yogurt/reeferTruck';
import * as at from './layout';
import { clamp01, COLORS, easeTo, smooth } from './look';
import type { Movers } from './movers';

export type TruckPhase = 'away' | 'backing' | 'docked' | 'leaving';

/** The trailer's tail as the truck comes onto the floor: clear of its east edge. */
export const ROAD_TAIL_X_M = FLOOR.xMaxM + 1.5;
/** Animation time from the edge to the dock, and from the dock off the floor, once it has closed up. */
export const BACK_IN_S = 11;
const DRIVE_OFF_S = 8;
const CLOSE_S = 1.6;
const CURTAIN_PER_S = 1.8;
const WHEEL_RADIUS_M = 0.52;

/** Its load, 11 rows of two from the front wall back: each pallet's long side along the trailer. */
export const TRUCK_LOAD = { rows: 11, pitchM: 1.215, firstZM: TRAILER.frontZM - 0.68, sideM: 0.55 } as const;

/** The south curtain's length and height, and what is left of it once drawn back to the front. */
const CURTAIN = { lengthM: TRAILER.frontZM - TRAILER.tailZM, heightM: TRAILER.roofM - TRAILER.deckM, gatheredFrac: 0.07 } as const;
/** The boxes to draw: not the refrigeration unit in front of the trailer, nor the wall the curtain stands in for. */
const BOXES = TRUCK_BOXES.filter(({ body, centre, size }) => {
  if (body === 'trailer' && centre[2] > TRAILER.frontZM) return false;
  return !(body === 'trailer' && centre[0] < 0 && size[0] < 0.1 && size[2] >= CURTAIN.lengthM - 0.01);
}).map((box) => ({ ...box, color: new THREE.Color(box.hex) }));

export interface CanTruck {
  readonly phase: TruckPhase;
  /** Where its trailer's tail stands. */
  readonly tailXM: number;
  /** How far its curtain is open, and the dock's roller door, 0–1. */
  readonly openFrac: number;
  /** Pallets the sim says are on board, of the load it came for. */
  readonly pallets: number;
  advance(store: ScmStoreSnapshot, clock: { timeS: number; speed: number; rate: number }, motionS: number): void;
  /** Draws it with `loaded` pallets on board. */
  draw(movers: Movers, loaded: number): void;
  /** Where pallet `n` of the load stands on the deck, in world metres. */
  slotM(n: number, out: THREE.Vector3): THREE.Vector3;
}

const _matrix = new THREE.Matrix4();
const _position = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const _slot = new THREE.Vector3();

export function createCanTruck(): CanTruck {
  let phase: TruckPhase = 'away';
  /** The sim's number of the truck shown, and its pallets as last heard. */
  let shownId: number | null = null;
  let pallets = 0;
  let load = 0;
  /** 0 at the floor's edge, 1 at the dock. */
  let wayIn = 0;
  let leftS = 0;
  let openFrac = 0;
  let tailXM: number = ROAD_TAIL_X_M;
  let wheelRad = 0;

  const slotM = (n: number, out: THREE.Vector3): THREE.Vector3 => {
    const row = Math.floor(n / 2);
    // The truck's own z runs from its tail (−8.25) to its cab, which points east.
    return out.set(tailXM - TRAILER.tailZM + TRUCK_LOAD.firstZM - row * TRUCK_LOAD.pitchM, TRAILER.deckM, at.DOCK.zM + (n % 2 === 0 ? 1 : -1) * TRUCK_LOAD.sideM);
  };

  return {
    get phase() {
      return phase;
    },
    get tailXM() {
      return tailXM;
    },
    get openFrac() {
      return openFrac;
    },
    get pallets() {
      return pallets;
    },
    slotM,
    advance(store, clock, motionS) {
      const wasXM = tailXM;
      const truck = store.truck;
      const leftOfArrivalS = truck?.state === 'arriving' ? (Math.max(0, truck.untilS - clock.timeS) / Math.max(clock.speed, 1e-9)) * clock.rate : 0;
      if (phase === 'away' && truck && (truck.state === 'loading' || leftOfArrivalS <= BACK_IN_S)) {
        phase = 'backing';
        shownId = truck.id;
        wayIn = 0;
        // Opened in the middle of a load, the page shows it at its dock.
        if (truck.state === 'loading') wayIn = 1;
      }
      if (truck && truck.id === shownId) {
        pallets = truck.pallets;
        load = truck.load;
      }
      const isHere = truck !== null && truck.id === shownId;
      if (phase === 'backing') {
        // As fast as it must to be there when the sim docks it, or at its own pace.
        const ownPace = 1 / BACK_IN_S;
        const needed = leftOfArrivalS > 0 ? (1 - wayIn) / leftOfArrivalS : ownPace * 4;
        wayIn = clamp01(wayIn + Math.max(ownPace, needed) * motionS);
        if (!isHere) wayIn = clamp01(wayIn + ownPace * 4 * motionS);
        if (wayIn >= 1) phase = 'docked';
      } else if (phase === 'docked' && !isHere) {
        phase = 'leaving';
        // The last the sim said of it was before its last pallet.
        pallets = load;
        leftS = 0;
      } else if (phase === 'leaving') {
        // Out of the next one's way, if that is due.
        const due = truck !== null && leftOfArrivalS < BACK_IN_S + DRIVE_OFF_S + CLOSE_S;
        leftS += motionS * (due ? 3 : 1);
        if (leftS >= CLOSE_S + DRIVE_OFF_S) {
          phase = 'away';
          shownId = null;
          pallets = 0;
        }
      }
      const drivenFrac = phase === 'leaving' ? clamp01((leftS - CLOSE_S) / DRIVE_OFF_S) : 0;
      const roadM = ROAD_TAIL_X_M - at.TRUCK_TAIL_X_M;
      if (phase === 'backing') tailXM = ROAD_TAIL_X_M - roadM * smooth(wayIn);
      else if (phase === 'docked') tailXM = at.TRUCK_TAIL_X_M;
      else if (phase === 'leaving') tailXM = at.TRUCK_TAIL_X_M + roadM * drivenFrac * drivenFrac;
      else tailXM = ROAD_TAIL_X_M;
      wheelRad = (wheelRad + (tailXM - wasXM) / WHEEL_RADIUS_M) % (2 * Math.PI);
      const opens = phase === 'docked' ? 1 : 0;
      openFrac = easeTo(openFrac, opens, CURTAIN_PER_S, motionS);
      if (Math.abs(openFrac - opens) < 0.01) openFrac = opens;
    },
    draw(movers, loaded) {
      if (phase === 'away') return;
      const originXM = tailXM - TRAILER.tailZM;
      const dockZM = at.DOCK.zM;
      // The truck's own z points east and its x north: a box's length lies along x here, its width along z.
      for (const { centre, size, color, moves, hinge } of BOXES) {
        const [cx, cy, cz] = centre;
        if (moves?.kind === 'door' && hinge) {
          // Its rear doors stand open against its sides while it loads.
          const swing = (moves.side === 'left' ? 1.5 : -1.5) * Math.PI * openFrac;
          const cos = Math.cos(swing);
          const sin = Math.sin(swing);
          const lx = hinge[0] + cx * cos + cz * sin;
          const lz = hinge[2] - cx * sin + cz * cos;
          movers.boxTurned(originXM + lz, hinge[1] + cy, dockZM - lx, size[0], size[1], size[2], swing + Math.PI / 2, color);
        } else if (moves?.kind === 'wheel') {
          _quaternion.setFromAxisAngle(Z_AXIS, -(wheelRad + moves.turnRad));
          movers.place('box', _matrix.compose(_position.set(originXM + cz, cy, dockZM - cx), _quaternion, _scale.set(size[2], size[1], size[0])), color);
        } else movers.box(originXM + cz, cy, dockZM - cx, size[2], size[1], size[0], color);
      }
      const shownFrac = 1 - (1 - CURTAIN.gatheredFrac) * openFrac;
      const lengthM = CURTAIN.lengthM * shownFrac;
      movers.box(originXM + TRAILER.frontZM - lengthM / 2, TRAILER.deckM + CURTAIN.heightM / 2, dockZM + TRAILER.widthM / 2 - 0.02, lengthM, CURTAIN.heightM, 0.05 + 0.1 * openFrac, COLORS.curtain);
      for (let n = 0; n < loaded; n++) {
        slotM(n, _slot);
        drawPallet(movers, _slot.x, _slot.y, _slot.z, COLORS.label);
      }
    },
  };
}

/** A finished pallet of cans, its base's underside at `yM`: the wooden base and the load in its wrap. */
export function drawPallet(movers: Movers, xM: number, yM: number, zM: number, color: THREE.Color, shrinkM = 0): void {
  const { lengthM, widthM, baseM, loadM } = at.CAN_PALLET_M;
  movers.box(xM, yM + baseM / 2, zM, lengthM - shrinkM, baseM, widthM - shrinkM, COLORS.wood);
  movers.box(xM, yM + baseM + (loadM - shrinkM) / 2, zM, lengthM - 0.02 - shrinkM, loadM - shrinkM, widthM - 0.06 - shrinkM, color, 0, COLORS.lid);
}

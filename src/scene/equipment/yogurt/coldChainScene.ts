// Stage 16 in the 3D view (phase 19, D29): the cold chain's pallets and the reefers at the north dock, drawn from the
// snapshot's coldChain. Every pallet and every reefer is boxes in one InstancedMesh, coloured per box (a wooden base, a
// load: cream, a warm cream in the warm room, frosted blue in the chiller), and the rooms' lamps are a second: the warm
// room's orange glow while it holds pallets, the chiller's frost while it chills, and since phase 20 (D30) the cold room's
// alarm strip in an excursion: amber while its air is over the limit, red while pallets are on QA hold, which show a
// red load. Two draw calls in all.
//
// The warm room shows each of its pallets, two high; the chiller and the cold room show how full they are, one box for
// each share of their positions, since the tunnel and the racks hold fewer visible places than the sim's positions.
// Pallets waiting past the wrapper stand in a row on its outfeed rollers; since phase 24 the pallet the palletizer builds,
// and the one riding through the wrapper, are the pallet line's (palletLine.ts), drawn in this mesh too. Since phase 29
// (D31) the reefers are the yard's (reeferTruck.ts): articulated trucks that arrive, open up, back in, load and leave,
// drawn in this mesh as well.
import { t } from '../../../i18n';
import * as THREE from 'three';
import type { ColdChainSnapshot, Snapshot } from '../../../contracts';
import { FLOOR, REEFER_YARD } from '../../layout';
import type { Kit } from '../liquid/kit';
import type { Equipment } from '../types';
import * as at from './layout';
import { yogurtOf } from './readings';

/** A yogurt pallet drawn: a 1.2 × 1.0 m base and its wrapped load, low enough for the cold room's rack levels. */
export const YOGURT_PALLET_M = { widthM: 1.2, depthM: 1.0, baseM: 0.14, loadM: 0.85 } as const;
const PALLET_TALL_M = YOGURT_PALLET_M.baseM + YOGURT_PALLET_M.loadM;

const COLORS = { base: 0x9a7a52, load: 0xf2efe6, warm: 0xf4dcb6, frost: 0xcfe3f2, held: 0xd98a80 } as const;
/** The cold room's alarm strip in an excursion (phase 20): amber over the limit, red with pallets on hold. */
const ALARM_HEX = { over: 0xffb020, held: 0xff3b30 } as const;

/** Floor places, centres in world metres, for a grid of `cols` × `rows` pallets inside a rect's walls. */
function grid(rect: { xMinM: number; xMaxM: number; zMinM: number; zMaxM: number }, cols: number, rows: number, levels: number, levelM: number, floorM = 0): [number, number, number][] {
  const places: [number, number, number][] = [];
  const pitchX = (rect.xMaxM - rect.xMinM) / cols;
  const pitchZ = (rect.zMaxM - rect.zMinM) / rows;
  for (let level = 0; level < levels; level++) {
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) places.push([rect.xMinM + (col + 0.5) * pitchX, floorM + level * levelM, rect.zMinM + (row + 0.5) * pitchZ]);
    }
  }
  return places;
}

/**
 * The warm room's places: 4 × 5 on the floor, two high, 40 for its 36 positions, inside its walls, with a strip 1.4 m
 * wide left free inside its door in the east wall (phase 29), where a stacker sets a pallet down.
 */
export const WARM_PLACES = grid({ xMinM: at.WARM_ROOM.xMinM + 0.3, xMaxM: at.WARM_ROOM.xMaxM - 1.5, zMinM: at.WARM_ROOM.zMinM + 0.3, zMaxM: at.WARM_ROOM.zMaxM - 0.3 }, 4, 5, 2, PALLET_TALL_M);
/** The chiller's: four along the roller track, two high, each a share of its positions. */
export const CHILLER_PLACES = grid({ xMinM: at.BLAST_CHILLER.xMinM + 0.2, xMaxM: at.BLAST_CHILLER.xMaxM - 0.2, zMinM: (at.BLAST_CHILLER.zMinM + at.BLAST_CHILLER.zMaxM) / 2 - 0.5, zMaxM: (at.BLAST_CHILLER.zMinM + at.BLAST_CHILLER.zMaxM) / 2 + 0.5 }, 4, 1, 2, PALLET_TALL_M, 0.4);
/**
 * The cold room's: two pallets on each level of each rack bay, the racks' two rows of six bays and three levels
 * (yogurtLine.ts coldRoom), 72 for its 360 positions.
 */
export const COLD_PLACES: [number, number, number][] = (() => {
  const places: [number, number, number][] = [];
  const r = at.COLD_ROOM;
  for (const yM of [0.14, 1.24, 2.34]) {
    for (const rowZM of [r.zMinM + 1.4, r.zMaxM - 1.4]) {
      for (let i = 0; i < 6; i++) {
        const bayXM = r.xMinM + 1.2 + i * 2.6 + 1.25;
        for (const dx of [-0.6, 0.6]) places.push([bayXM + dx, yM, rowZM]);
      }
    }
  }
  return places;
})();
/** Pallets waiting by the wrapper, in a row along the line toward the rooms. */
/**
 * Pallets waiting past the wrapper, on the outfeed rollers along the line toward the rooms (phase 24): six, 1.3 m
 * apart, from where the line's pallet leaves its rollers (palletLine.ts LEAVE_X_M).
 */
export const STAGING_PLACES: [number, number, number][] = Array.from({ length: 6 }, (_, i) => [at.PALLET_LINE.outfeed.xMinM + 0.75 + i * 1.3, at.PALLET_LINE.rollerTopM, at.LINE_Z_M]);

/** A docked reefer's tail: at the dock leveller, in front of the cold room's north wall. */
export const REEFER_M = { tailZM: at.COLD_ROOM.zMinM - 1.2 } as const;

/** How many of `places` a room `held` of `capacity` fills: every pallet, or its share where the places are fewer. */
export function shownPallets(held: number, capacity: number | undefined, places: number): number {
  if (!(held > 0)) return 0;
  if (capacity === undefined || capacity <= places) return Math.min(held, places);
  return Math.min(places, Math.max(1, Math.round((held / capacity) * places)));
}

const coldChainOf = (snapshot: Snapshot): ColdChainSnapshot | undefined => yogurtOf(snapshot)?.coldChain;

/**
 * Instances another part of the wing draws in the cold chain's box mesh, ahead of the pallets, so they cost no draw
 * call of their own: the wing's moving parts (phase 23, wingMotion.ts).
 */
export interface SharedBoxes {
  readonly count: number;
  /** Hands over the mesh and the first index of the instances it may write. */
  bind(mesh: THREE.InstancedMesh, offset: number): void;
}

/**
 * A sphere round the whole yogurt wing, its reefer yard and the road behind it, where the reefers drive in from the
 * floor's east edge and off beyond its west one (phase 29).
 */
export function wingSphere(): THREE.Sphere {
  const xMinM = FLOOR.xMinM - 3;
  const xMaxM = FLOOR.xMaxM + 3;
  const zMinM = REEFER_YARD.rect.zMinM - 1;
  const zMaxM = at.WARM_ROOM.zMaxM + 1;
  const centre = new THREE.Vector3((xMinM + xMaxM) / 2, 2, (zMinM + zMaxM) / 2);
  return new THREE.Sphere(centre, Math.hypot((xMaxM - xMinM) / 2, (zMaxM - zMinM) / 2, 4));
}

/**
 * The parts of the dispatch that move on their own clock (phase 29): the reefers' yard, and the stackers that carry the
 * pallets between the line and the rooms. Each also draws as a sharer.
 */
export interface Dispatch {
  yard?: { advance(snapshot: Snapshot, realDtS: number): void; state(): Readonly<Record<string, number | string | boolean>> };
  transfers?: {
    advance(snapshot: Snapshot, realDtS: number): void;
    state(): Readonly<Record<string, number | string | boolean>>;
    /** Pallets to add to what each room shows, while a stacker has yet to lift one or to set it down. */
    adjust(): Readonly<Record<'staging' | 'warmRoom' | 'chiller' | 'coldRoom', number>>;
    /** Someone on foot: the rooms' rapid doors open for them too. */
    openFor: NonNullable<Equipment['openFor']>;
  };
}

export function coldChainTokens(kit: Kit, shared: readonly SharedBoxes[] = [], dispatch: Dispatch = {}): Equipment {
  const root = new THREE.Group();
  root.name = 'yogurt-pallets';
  // Tokens, not a machine: they stand in the rooms and on the yard (tests skip them as a machine).
  root.userData = { equipmentId: 'yogurt-pallets', stage: 16, tokens: true };
  const palletSlots = WARM_PLACES.length + CHILLER_PLACES.length + COLD_PLACES.length + STAGING_PLACES.length;
  const sharedCount = shared.reduce((total, each) => total + each.count, 0);
  const capacity = sharedCount + palletSlots * 2;
  const boxMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 });
  const boxes = new THREE.InstancedMesh(kit.shape('box'), boxMaterial, capacity);
  boxes.name = 'coldChainBoxes';
  // The instances stand all over the wing and its yard: the machines' moving parts from the silo (phase 23) to the cold
  // room, and the reefers backing in. A sphere round all of it bounds them; one round the cold chain alone (as before
  // phase 25) let the camera cull every moving part of stages 11–14 once it looked closely at them.
  boxes.boundingSphere = wingSphere();
  // The rooms' lamps: unlit, so they read as light in both themes.
  const glowMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  const glows = new THREE.InstancedMesh(kit.shape('box'), glowMaterial, 3);
  glows.name = 'roomGlows';
  glows.boundingSphere = wingSphere();
  const noPick = (): void => {};
  boxes.raycast = noPick;
  glows.raycast = noPick;
  root.add(boxes, glows);
  // The shared instances first, one sharer after another: their indices stay put while the pallets' count changes.
  shared.reduce((first, each) => {
    each.bind(boxes, first);
    return first + each.count;
  }, 0);
  boxes.count = sharedCount;
  const release = kit.hold();

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const color = new THREE.Color();
  const colorOf = Object.fromEntries(Object.entries(COLORS).map(([key, hex]) => [key, new THREE.Color(hex)])) as Record<keyof typeof COLORS, THREE.Color>;
  // The glows: the warm room's strip along its south wall's top, the chiller's along its roof's underside.
  const glowAt = [
    { xM: (at.WARM_ROOM.xMinM + at.WARM_ROOM.xMaxM) / 2, yM: at.WARM_ROOM.wallM - 0.15, zM: at.WARM_ROOM.zMaxM - 0.15, sizeM: [at.WARM_ROOM.xMaxM - at.WARM_ROOM.xMinM - 0.6, 0.12, 0.08], hex: 0xff9a3c },
    { xM: (at.BLAST_CHILLER.xMinM + at.BLAST_CHILLER.xMaxM) / 2, yM: at.BLAST_CHILLER.heightM - 0.25, zM: (at.BLAST_CHILLER.zMinM + at.BLAST_CHILLER.zMaxM) / 2, sizeM: [at.BLAST_CHILLER.xMaxM - at.BLAST_CHILLER.xMinM - 0.4, 0.06, 1.6], hex: 0x9fd4ff },
    // The cold room's alarm, along the top of its south wall, facing the aisle; its colour is the excursion's.
    { xM: (at.COLD_ROOM.xMinM + at.COLD_ROOM.xMaxM) / 2, yM: at.COLD_ROOM.wallM - 0.15, zM: at.COLD_ROOM.zMaxM + 0.06, sizeM: [at.COLD_ROOM.xMaxM - at.COLD_ROOM.xMinM - 0.6, 0.14, 0.08], hex: ALARM_HEX.over },
  ] as const;

  let shownKey = '';
  const state = { warm: 0, chiller: 0, cold: 0, held: 0, staging: 0, warmGlow: false, frostGlow: false, alarm: 'off' as 'off' | 'over' | 'held' };

  function place(snapshot: Snapshot): void {
    const chain = coldChainOf(snapshot);
    const pallets = chain?.pallets ?? [];
    const count = (where: string): number => pallets.reduce((n, pallet) => n + (pallet.place === where ? 1 : 0), 0);
    // A pallet a stacker carries shows in its new room once it is set down, and where it stood until it is lifted.
    const moving = dispatch.transfers?.adjust();
    const held_ = (inRoom: number, room: 'staging' | 'warmRoom' | 'chiller' | 'coldRoom'): number => Math.max(0, inRoom + (moving?.[room] ?? 0));
    const warm = chain ? shownPallets(held_(chain.warmRoom.pallets, 'warmRoom'), chain.warmRoom.capacity, WARM_PLACES.length) : 0;
    const chilling = chain ? shownPallets(held_(chain.chiller.pallets, 'chiller'), chain.chiller.capacity, CHILLER_PLACES.length) : 0;
    const cold = chain ? shownPallets(held_(chain.coldRoom.positionsUsed, 'coldRoom'), chain.coldRoom.capacity, COLD_PLACES.length) : 0;
    const staging = Math.min(held_(count('staging'), 'staging'), STAGING_PLACES.length);
    // The cold room's excursion (phase 20): its share of held pallets shows red, and the alarm strip lights.
    const excursion = chain?.coldRoom.excursion ?? null;
    const heldCount = count('coldRoom') > 0 ? pallets.reduce((n, each) => n + (each.place === 'coldRoom' && each.qaHold ? 1 : 0), 0) : 0;
    const held = chain && heldCount > 0 ? Math.min(cold, Math.max(1, Math.round((cold * heldCount) / Math.max(1, chain.coldRoom.positionsUsed)))) : 0;
    const alarm: 'off' | 'over' | 'held' = (excursion?.palletsHeld ?? 0) > 0 ? 'held' : excursion && (excursion.overSinceS !== null || excursion.coolingDown) ? 'over' : 'off';
    const key = `${warm}|${chilling}|${cold}|${held}|${alarm}|${staging}`;
    if (key === shownKey) return;
    shownKey = key;
    let n = sharedCount;
    const put = (xM: number, yM: number, zM: number, sx: number, sy: number, sz: number, tint: THREE.Color): void => {
      matrix.compose(position.set(xM, yM + sy / 2, zM), quaternion, scale.set(sx, sy, sz));
      boxes.setMatrixAt(n, matrix);
      boxes.setColorAt(n, tint);
      n += 1;
    };
    const pallet = ([xM, yM, zM]: readonly [number, number, number], tint: THREE.Color, loadFrac = 1): void => {
      const { widthM, depthM, baseM, loadM } = YOGURT_PALLET_M;
      put(xM, yM, zM, widthM, baseM, depthM, colorOf.base);
      if (loadFrac > 0) put(xM, yM + baseM, zM, widthM - 0.08, loadM * loadFrac, depthM - 0.06, tint);
    };
    WARM_PLACES.slice(0, warm).forEach((at_) => pallet(at_, colorOf.warm));
    CHILLER_PLACES.slice(0, chilling).forEach((at_) => pallet(at_, colorOf.frost));
    COLD_PLACES.slice(0, cold).forEach((at_, i) => pallet(at_, i < held ? colorOf.held : colorOf.load));
    STAGING_PLACES.slice(0, staging).forEach((at_) => pallet(at_, colorOf.load));
    boxes.count = n;
    boxes.instanceMatrix.needsUpdate = true;
    if (boxes.instanceColor) boxes.instanceColor.needsUpdate = true;
    // The glows: lit while the room holds pallets.
    let g = 0;
    const lit = [warm > 0, chilling > 0, alarm !== 'off'];
    glowAt.forEach((glow, i) => {
      if (!lit[i]) return;
      const [sx, sy, sz] = glow.sizeM;
      matrix.compose(position.set(glow.xM, glow.yM, glow.zM), quaternion, scale.set(sx, sy, sz));
      glows.setMatrixAt(g, matrix);
      glows.setColorAt(g, color.setHex(i === 2 && alarm === 'held' ? ALARM_HEX.held : glow.hex));
      g += 1;
    });
    glows.count = g;
    glows.instanceMatrix.needsUpdate = true;
    if (glows.instanceColor) glows.instanceColor.needsUpdate = true;
    Object.assign(state, { warm, chiller: chilling, cold, held, staging, warmGlow: lit[0], frostGlow: lit[1], alarm });
  }

  return {
    id: 'yogurt-pallets',
    stage: 16,
    label: 'Reefer dock',
    object: root,
    labelAnchorM: [at.DOCK_DOORS_X_M[1], 4.6, REEFER_M.tailZM - 2],
    labelText: (snapshot) => {
      const chain = coldChainOf(snapshot);
      if (!chain) return '';
      const loading = chain.reefers?.find((reefer) => reefer.state === 'loading');
      return loading ? t`reefer ${loading.id} ${loading.pallets}/${loading.load}` : t`${chain.reefersShipped} shipped`;
    },
    update(snapshot, realDtS) {
      // The stackers first: the rooms show what they have set down.
      dispatch.transfers?.advance(snapshot, realDtS);
      place(snapshot);
      dispatch.yard?.advance(snapshot, realDtS);
    },
    openFor: (points) => dispatch.transfers?.openFor(points),
    // `reefers` is the yard's: the reefers the 3D view shows, on the yard or at a door.
    debugState: () => ({ ...state, reefers: 0, ...(dispatch.yard?.state() ?? {}), ...(dispatch.transfers?.state() ?? {}) }),
    dispose() {
      root.removeFromParent();
      boxMaterial.dispose();
      glowMaterial.dispose();
      boxes.dispose();
      glows.dispose();
      release();
    },
  };
}

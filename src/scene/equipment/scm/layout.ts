// Where the condensed milk line's machines stand (phase 32, plan 13's floor plan): one table for the machines
// (machines.ts), their moving parts (processMotion.ts, canLine.ts, storeMotion.ts), the pipes between them
// (../../scmPipes.ts) and the tests that keep them apart. World metres, as layout.ts: the row runs west to east south of
// the quarantine and the packaging hall, from z 22 to 37, between them and the lane the UHT trucks leave by (z 39.5).
//
// The overview looks north over the row at the names of the two zones behind it (z 19.5 to 22), so whatever stands in
// front of a name, the quarantine's from x −10.4 to 11.6 or the packaging hall's from 14.6 to 29.7 (at 1280 × 720, where
// they reach furthest), keeps its back edge south of 22.6 m plus 0.9 m for each metre of its height, and the tall
// machines stand to the south.
import type { PointM } from '../../layout';

/** A vertical vessel on legs, from the floor up: legs, an optional cone, the body, a dome. */
export interface VesselM {
  readonly xM: number;
  readonly zM: number;
  readonly radiusM: number;
  readonly legsM: number;
  readonly coneM: number;
  readonly bodyM: number;
  readonly domeM: number;
}
export const vesselTopM = (v: VesselM): number => v.legsM + v.coneM + v.bodyM + v.domeM;

/* Stage 17: the line's own raw milk, the separator that sets its fat, the sugar and its syrup */

/** 60,000 L (plant.json scm.silo): 1.7 m in radius, 6.6 m of it. */
export const MILK_SILO: VesselM = { xM: -9.1, zM: 32.2, radiusM: 1.7, legsM: 0.6, coneM: 0, bodyM: 6.6, domeM: 0.5 };
export const SEPARATOR = { xM: -9.3, zM: 35.6, lengthM: 1.5, depthM: 1.3 } as const;
export const MILK_TANK: VesselM = { xM: -7.3, zM: 35.8, radiusM: 0.7, legsM: 0.4, coneM: 0, bodyM: 1.6, domeM: 0.2 };
/** 60,000 kg of sugar at about 850 kg/m³ (sim assumption): 1.8 m in radius with a cone below. */
export const SUGAR_SILO: VesselM = { xM: -5.2, zM: 32.8, radiusM: 1.8, legsM: 0.7, coneM: 1.4, bodyM: 6.1, domeM: 0.4 };
export const SYRUP_TANK: VesselM = { xM: -5.2, zM: 35.9, radiusM: 0.8, legsM: 0.4, coneM: 0, bodyM: 1.8, domeM: 0.2 };

/* Stage 18: the forewarmer and the falling-film evaporator's three effects */

export const FOREWARMER = { xM: -2.4, zM: 35.6, lengthM: 2.5, depthM: 0.9, heightM: 1.9 } as const;
/** Each effect: a tall calandria whose tubes the milk falls down, and in front of it the separator that takes the vapour off. */
export const EVAPORATOR = {
  effectsXM: [-1.7, 0.7, 3.1],
  zM: 32.1,
  calandria: { radiusM: 0.42, fromM: 1.1, toM: 8.2 },
  separator: { radiusM: 0.5, dzM: 1.45, fromM: 0.9, bodyM: 2.0 },
  condenser: { xM: 4.75, zM: 32.0, radiusM: 0.36, fromM: 3.6, toM: 7.0 },
  /** The frame's two gangways, reached by a ladder at its west side. */
  platformsM: [3.8, 7.0],
} as const;
/** The density meter after the last effect, whose lamp shows whether the milk goes forward. */
export const DENSITY_METER: PointM = [3.75, 0.62, 34.55];

/* Stage 19: the flash cooler, and the lactose seed */

export const FLASH_COOLER: VesselM = { xM: 4.6, zM: 35.4, radiusM: 0.62, legsM: 0.9, coneM: 0.6, bodyM: 2.2, domeM: 0.35 };
export const SEED_DOSER = { xM: 2.6, zM: 35.9, radiusM: 0.34 } as const;

/* Stage 20: the crystallizing tanks, two by two */

/** 30,000 kg at 1.3 kg/L is 23 m³: 1.4 m in radius, 3.6 m of body over a cone. */
export const CRYSTALLIZERS: readonly VesselM[] = [31.1, 34.3].flatMap((zM) =>
  [7.0, 10.0].map((xM): VesselM => ({ xM, zM, radiusM: 1.4, legsM: 0.6, coneM: 0.5, bodyM: 3.6, domeM: 0.3 })),
);

/* Stage 21: the empty cans, the Elmar filler, the Angelus seamer and their checks */

/** The belts' top, where the cans stand. */
export const BELT_Y_M = 0.95;
/** A 397 g can: 75 mm across and 83 mm tall (plan 13, "Sources"). */
export const CAN_M = { radiusM: 0.0375, heightM: 0.083 } as const;
/** Cans queue 5 mm apart on the belts ahead of the filler. */
export const QUEUE_PITCH_M = 0.08;
/** The filling line: the belt the cans come to the filler on, and leave the seamer on. */
export const LINE_Z_M = 31.6;
/** The empty cans' belt, behind it, the belt that joins the two at the west, and the radius of its corners. */
export const EMPTY_Z_M = 26.4;
export const CROSS_X_M = 13.4;
export const CORNER_RADIUS_M = 0.35;

export const DEPALLETIZER = { xM: 21.3, zM: EMPTY_Z_M, lengthM: 2.8, depthM: 1.9, heightM: 2.6 } as const;
/** The pallet of empty cans under the depalletizer's magnet, and the table it sets each layer on. */
export const CAN_STACK = { xM: 22.0, lengthM: 1.2, widthM: 1.0, layers: 24, cansPerLayer: 200 } as const;
export const CAN_TABLE = { xM: 20.5, lengthM: 1.15, widthM: 1.1 } as const;
export const CAN_STERILIZER = { xM: 16.9, zM: EMPTY_Z_M, lengthM: 3.4, depthM: 0.8, heightM: 1.75 } as const;

const TAU = 2 * Math.PI;
/** The pitch radius of a wheel with `pockets` pockets `pitchM` apart. */
const pitchRadiusM = (pockets: number, pitchM: number): number => (pockets * pitchM) / TAU;
/** A star wheel hands its cans to the big wheel at 45° in front of it: how far apart, along x and along z, the centres are. */
const HANDOVER = Math.SQRT1_2;

/** The timing screw that opens the queue out to the filler's pitch starts here, and ends at the infeed star. */
export const WORM_FROM_X_M = 14.45;
/** The Elmar RPE-514I: 14 pistons on 6¼ inch centres (plan 13, "Sources"), fed and emptied by a star wheel each. */
export const FILLER = (() => {
  const pistons = 14;
  const pitchM = 0.15875;
  const starPockets = 8;
  const radiusM = pitchRadiusM(pistons, pitchM);
  const starRadiusM = pitchRadiusM(starPockets, pitchM);
  const reachM = (radiusM + starRadiusM) * HANDOVER;
  return { xM: 16.0, zM: LINE_Z_M - reachM - starRadiusM, pistons, pitchM, radiusM, starPockets, starRadiusM, starDxM: reachM, starDzM: reachM } as const;
})();

/**
 * The Angelus 60L: six seaming heads, and a transfer chain with a can every 152.4 mm (plan 13, "Sources"). Its turret's
 * pitch is not published: 240 mm leaves each head room for its two seaming rolls (sim assumption).
 */
export const SEAMER = (() => {
  const heads = 6;
  const pitchM = 0.24;
  const chainPitchM = 0.1524;
  const starPockets = 6;
  const radiusM = pitchRadiusM(heads, pitchM);
  const starRadiusM = pitchRadiusM(starPockets, chainPitchM);
  const reachM = (radiusM + starRadiusM) * HANDOVER;
  return { xM: 18.4, zM: LINE_Z_M - reachM - starRadiusM, heads, pitchM, chainPitchM, radiusM, starPockets, starRadiusM, starDxM: reachM, starDzM: reachM } as const;
})();

export const CHECKWEIGHER = { xM: 20.2, zM: LINE_Z_M, lengthM: 0.7 } as const;
/** Where the checkweigher's pusher takes a light or a heavy can off the belt, and the bin it falls in. */
export const REJECT_X_M = 20.75;
export const REJECT_BIN = { xM: REJECT_X_M, zM: 32.3, sizeM: 0.44, heightM: 0.55 } as const;
export const LABELLER = { xM: 21.9, zM: LINE_Z_M, lengthM: 1.1 } as const;
export const SEAM_BENCH = { xM: 16.5, zM: 33.35, lengthM: 1.8, depthM: 0.7, topM: 0.9 } as const;
export const LID_SUPPLY = { xM: 18.9, zM: 33.35, lengthM: 1.0, depthM: 0.8 } as const;

/* Stage 22: trays, pallets, the rack and its crane, and the dock */

export const TRAY_PACKER = { xM: 25.3, zM: LINE_Z_M, lengthM: 1.9, depthM: 1.3 } as const;
/** Where the belt ends and the cans are grouped, 6 × 4, on their tray. */
export const BELT_END_X_M = TRAY_PACKER.xM - 0.45;
export const TRAY_M = { lengthM: 0.455, widthM: 0.305, heightM: 0.085, alongCans: 6, acrossCans: 4 } as const;
export const PALLETIZER = { xM: 27.25, zM: LINE_Z_M, lengthM: 1.9, depthM: 1.9, heightM: 2.9 } as const;
/**
 * A pallet of cans on its 1.2 × 1.0 m base (plan 13): 12 layers of 8 trays, four by two. Its long side lies along x all
 * the way: across the rack's rows, and along the truck.
 */
export const CAN_PALLET_M = { lengthM: 1.2, widthM: 1.0, baseM: 0.14, loadM: 1.02, layers: 12, layerCols: 4, layerRows: 2 } as const;
/** The rollers' top, which the pallets ride on from the palletizer to the crane and from the crane to the dock. */
export const ROLLER_TOP_M = 0.45;
/**
 * The can store: a rack either side of an aisle a crane runs in. Each of its 36 places is 1.0 m of a bay and stands for a
 * truckload, 22 of the store's 800 positions (storeMotion.ts). The west row is two bays shorter at its north end, where
 * it would stand in front of the packaging hall's name.
 */
export const RACK = {
  /** The two rows' centres and their bays, and the aisle's centre between them. */
  rows: [
    { xM: 28.8, bays: 2 },
    { xM: 31.3, bays: 4 },
  ],
  aisleXM: 30.05,
  depthM: 1.2,
  /** Both rows end here, before the crane's stations. */
  zMaxM: 30.74,
  bayM: 2.16,
  levelsM: [0.12, 1.42, 2.72],
  topM: 4.0,
} as const;
/** Where a row of `bays` begins. */
export const rowFromZM = (bays: number): number => RACK.zMaxM - bays * RACK.bayM;
/** Where the crane takes a pallet that the palletizer sends straight to it, and where it sets one down for the truck. */
export const STATION_Z_M = LINE_Z_M;
export const INFEED_STATION: PointM = [RACK.rows[0].xM, ROLLER_TOP_M, STATION_Z_M];
export const OUTFEED_STATION: PointM = [RACK.rows[1].xM, ROLLER_TOP_M, STATION_Z_M];
/** The dock: a door in the store's east side, and its leveller outside it, which slopes up to the trailer's deck. */
export const DOCK = { wallXM: 32, zM: STATION_Z_M, levellerM: 1.2, doorWidthM: 2.7, doorHeightM: 3.0 } as const;
export const TRUCK_TAIL_X_M = DOCK.wallXM + DOCK.levellerM;
/** The bench where the plates of yeasts and moulds are read, and the board that shows which batches they have cleared. */
export const RELEASE_BENCH = { xM: 25.8, zM: 28.2, lengthM: 2.4, depthM: 0.7 } as const;

/** The row's edges: every machine stands inside, but the dock's leveller and its truck. */
export const ROW = { xMinM: -11, xMaxM: 32, zMinM: 22, zMaxM: 37 } as const;

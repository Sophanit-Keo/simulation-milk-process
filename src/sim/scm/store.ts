// Stage 22 (phase 32, D37): the cans are packed on trays and pallets and wait in the store, a batch a shift. Heat no
// longer reaches the milk once it is canned, so a batch is held until its yeast and mould plates are read; then it ships,
// oldest first, a truck's load at a time from the store's one dock.
//
// The store counts cans: a batch's trays and pallets follow from them (H145), so a failed teardown's cans simply go.
import { dayToS, SECONDS_PER_DAY, sToH, type PlantConfig, type ScmStoreSnapshot, type ScmTruckState } from '../../contracts';
import type { LogTag, LogWriter } from '../log';
import { shiftCode } from '../shifts';
import type { ScmCanEvent } from './canning';

/** Times this close count as the same. */
const EPS = 1e-9;

interface Batch {
  code: string;
  shiftStartS: number;
  /** Closed once the next batch starts; its last tray and pallet then go as they are. */
  closed: boolean;
  released: boolean;
  cans: number;
  /** Pallets taken by trucks. */
  shipped: number;
  /** Made before the plant opened: in the store, but not in what it counts as made. */
  before: boolean;
}

export interface ScmStoreTotals {
  cansPacked: number;
  /** Cans a failed teardown pulled back out. */
  cansPulled: number;
  batchesReleased: number;
  trucksShipped: number;
  palletsShipped: number;
}

export interface ScmStore {
  step(timeS: number, events: readonly ScmCanEvent[], log: LogWriter): void;
  view(): ScmStoreSnapshot;
  totals(): Readonly<ScmStoreTotals>;
}

export interface ScmStoreOptions {
  /** Open with the last holdDays' batches in the store (the default), or empty, for tests. */
  history?: boolean;
}

export function createScmStore(config: PlantConfig, openS: number, options: ScmStoreOptions = {}): ScmStore {
  const { store: plant, filler, seamer, canningClean } = config.scm;
  const { batchS, firstShiftStartS } = config.quality;
  const tag: LogTag = { topic: 'scm', line: 'scm' };
  const totals: ScmStoreTotals = { cansPacked: 0, cansPulled: 0, batchesReleased: 0, trucksShipped: 0, palletsShipped: 0 };
  const releaseAtS = (batch: Batch): number => batch.shiftStartS + batchS + dayToS(plant.holdDays);

  /** Trays and pallets of a batch: whole ones while it is open, the part-full last ones too once it is closed. */
  const traysOf = ({ cans, closed }: Batch): number => (closed ? Math.ceil : Math.floor)(cans / plant.cansPerTray);
  const palletsOf = (batch: Batch): number => (batch.closed ? Math.ceil : Math.floor)(traysOf(batch) / plant.traysPerPallet);
  const inStore = (batch: Batch): number => palletsOf(batch) - batch.shipped;

  let batches: Batch[] = options.history === false ? [] : openingBatches();
  /** What batches made since the opening held when they had all shipped. */
  const gone = { trays: 0, pallets: 0 };
  let truck: { id: number; state: ScmTruckState; loaded: number; untilS: number } | null = null;
  let nextTruckId = 1;

  /** The shifts of the last holdDays and one more, whose plates are read as the plant opens: each a usual shift's cans. */
  function openingBatches(): Batch[] {
    const perDay = Math.round(SECONDS_PER_DAY / batchS);
    const count = Math.round(plant.holdDays * perDay) + 1;
    return Array.from({ length: count }, (_, i): Batch => {
      const startS = openS - (count - i) * batchS;
      const cans = usualCans(startS);
      return { code: shiftCode('SCM', startS, firstShiftStartS, batchS), shiftStartS: startS, closed: true, released: startS + batchS + dayToS(plant.holdDays) <= openS + EPS, cans, shipped: 0, before: true };
    });
  }

  /** What a shift from startS makes at the plant's rate: its running hours, less the light cans and those cut open. */
  function usualCans(startS: number): number {
    const cleanAtS = (((canningClean.atS - startS) % SECONDS_PER_DAY) + SECONDS_PER_DAY) % SECONDS_PER_DAY;
    const runS = batchS - Math.max(0, Math.min(batchS, cleanAtS + canningClean.durationS) - Math.min(batchS, cleanAtS));
    const filled = filler.rateCansPerH * sToH(runS);
    return Math.round(filled * (1 - filler.lightCanFrac)) - seamer.heads * Math.round(runS / seamer.teardownEveryS);
  }

  const releasedPallets = (): number => batches.reduce((sum, batch) => sum + (batch.released ? inStore(batch) : 0), 0);

  /** Takes pallets for the truck, from the oldest released batch on; a batch that has all shipped leaves the list. */
  function load(pallets: number): void {
    let left = pallets;
    for (const batch of batches) {
      if (left <= 0) break;
      if (!batch.released) continue;
      const out = Math.min(left, inStore(batch));
      batch.shipped += out;
      left -= out;
    }
    totals.palletsShipped += pallets - left;
    batches = batches.filter((batch) => {
      if (!batch.released || inStore(batch) > 0) return true;
      if (!batch.before) {
        gone.trays += traysOf(batch);
        gone.pallets += palletsOf(batch);
      }
      return false;
    });
  }

  function stepTruck(timeS: number, log: LogWriter): void {
    if (!truck && releasedPallets() >= plant.palletsPerTruck) {
      truck = { id: nextTruckId, state: 'arriving', loaded: 0, untilS: timeS + plant.truckArriveS };
      nextTruckId += 1;
    }
    if (!truck) return;
    if (truck.state === 'arriving' && timeS >= truck.untilS - EPS) {
      truck.state = 'loading';
      truck.untilS += plant.truckLoadS;
    }
    if (truck.state !== 'loading') return;
    // The pallets go on evenly over the loading time.
    const doneFrac = Math.min(1, Math.max(0, 1 - (truck.untilS - timeS) / plant.truckLoadS));
    const due = Math.floor(plant.palletsPerTruck * doneFrac + EPS);
    if (due > truck.loaded) {
      load(due - truck.loaded);
      truck.loaded = due;
    }
    if (timeS >= truck.untilS - EPS) {
      totals.trucksShipped += 1;
      log(timeS, 'info', `Can store: truck ${truck.id} left with ${truck.loaded} pallets of condensed milk`, tag);
      truck = null;
    }
  }

  return {
    step(timeS, events, log) {
      for (const event of events) {
        let batch = batches.find((one) => one.code === event.batch && !one.before);
        if (event.kind === 'held') {
          if (batch) batch.cans -= event.cans;
          totals.cansPulled += event.cans;
          continue;
        }
        if (!batch) {
          for (const open of batches) open.closed = true;
          batch = { code: event.batch, shiftStartS: event.shiftStartS, closed: false, released: false, cans: 0, shipped: 0, before: false };
          batches.push(batch);
        }
        batch.cans += event.cans;
        totals.cansPacked += event.cans;
      }
      for (const batch of batches) {
        if (batch.released || !batch.closed || timeS < releaseAtS(batch) - EPS) continue;
        batch.released = true;
        totals.batchesReleased += 1;
        log(timeS, 'ok', `Can store: batch ${batch.code} released, its yeast and mould plates clear after ${plant.holdDays} days`, tag);
      }
      stepTruck(timeS, log);
    },
    view() {
      const open = batches.find((batch) => !batch.closed);
      const made = batches.filter((batch) => !batch.before);
      const pallets = (list: readonly Batch[]): number => list.reduce((sum, batch) => sum + inStore(batch), 0);
      return {
        tempC: plant.tempC,
        batches: batches.map((batch) => ({
          code: batch.code,
          state: batch.released ? 'released' : batch.closed ? 'hold' : 'open',
          cans: batch.cans,
          pallets: inStore(batch),
          releaseS: batch.closed ? releaseAtS(batch) : null,
        })),
        palletsHeld: pallets(batches.filter((batch) => !batch.released)),
        palletsReleased: releasedPallets(),
        positions: plant.positions,
        openTrays: open ? traysOf(open) - plant.traysPerPallet * palletsOf(open) : 0,
        traysMade: gone.trays + made.reduce((sum, batch) => sum + traysOf(batch), 0),
        palletsMade: gone.pallets + made.reduce((sum, batch) => sum + palletsOf(batch), 0),
        truck: truck ? { id: truck.id, state: truck.state, pallets: truck.loaded, load: plant.palletsPerTruck, untilS: truck.untilS } : null,
        trucksShipped: totals.trucksShipped,
        palletsShipped: totals.palletsShipped,
      };
    },
    totals: () => ({ ...totals }),
  };
}

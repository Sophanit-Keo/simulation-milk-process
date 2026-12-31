import type { Snapshot, StageId } from '../contracts';
import { msg, tr } from '../i18n';
import { STATE_ROWS as LIQUID_STATE_ROWS, type StateRow, type StateText } from './liquidRows';
import { chillerText, coldChainOf, coldRoomText, reefersText, releaseText, traysText, warmRoomText } from './coldChainRows';
import { dockText, fillerText, lastPalletText, lastSsccText, nextPickText, packerText, palletText } from './packsRows';
import {
  p8BatchText,
  p8FillText,
  p8HepaText,
  p8HygieneText,
  p8MagazinesText,
  p8Of,
  p8RejectsText,
  p8SealTestText,
  p8SealText,
  p8StateText,
} from './p8Rows';
import {
  scmBatchText,
  scmCanningText,
  scmEffectsText,
  scmEvaporatorText,
  scmFillerText,
  scmFillText,
  scmFlashText,
  scmLactoseText,
  scmMilkSiloText,
  scmNextCleanText,
  scmOf,
  scmPlacesText,
  scmRatioText,
  scmRawMilkText,
  scmRejectsText,
  scmReleaseText,
  scmSeamChecksText,
  scmSeamerText,
  scmSmoothText,
  scmSteamText,
  scmSugarSiloText,
  scmSupplyText,
  scmSyrupText,
  scmTankText,
  scmTeardownText,
  scmTraysText,
  scmTruckText,
} from './scmRows';
import {
  bufferProductText,
  changeoverText,
  heatCleaningText,
  heatModeText,
  nextProductText,
  productText,
  setWaitText,
  steamText,
  tankText,
} from './yogurtRows';

/** A state row of the info panel, read from the whole snapshot. */
export interface PanelStateRow {
  key: string;
  /** In English: the panel shows it through tr(). */
  label: string;
  read(snapshot: Snapshot): StateText;
}

const fromLiquid = (rows: readonly StateRow[] | undefined): PanelStateRow[] =>
  (rows ?? []).map(({ key, label, read }) => ({ key, label, read: (snapshot) => read(snapshot.liquid) }));

const NAMES = ['A', 'B'] as const;

/**
 * The aseptic tank's sterile-air filter (contracts v4): failed while a filter scenario acts on the plant,
 * the deviation that turns the tank amber; intact otherwise.
 */
export function sterileAirText(snapshot: Pick<Snapshot, 'scenarios'>): StateText {
  const failed = snapshot.scenarios?.runs.some((run) => run.id === 'sterileAirFilterFailure' && run.endedS === null);
  return failed ? { text: tr('Filter failed · deviation, batches held'), status: 'bad' } : { text: tr('Filter intact'), status: 'ok' };
}
const traysPerPallet = (snapshot: Snapshot): number => snapshot.stages[8]?.values.traysPerPallet ?? 0;

/** The yogurt part of a snapshot, or undefined for an older one. */
const yogurtOf = (snapshot: Snapshot) => (snapshot as Partial<Snapshot>).yogurt;

/** The yogurt line's three fermentation tanks, numbered from 1 as the stage's values are. */
const TANK_NUMBERS = [1, 2, 3] as const;
/** The condensed milk line's four crystallizing tanks (phase 32). */
const SCM_TANK_NUMBERS = [1, 2, 3, 4] as const;

/**
 * Every stage's state rows above its values: the liquid line's (liquidRows.ts), the tank's sterile air (v4) and, from contracts v3, each
 * filler's state (stage 7), each tray packer lane and the pallet it builds, with the newest pallet's SSCC
 * (stage 8), and the next pick and the dock (stage 10). Stage 9 lists its batches in a panel part instead
 * (batchList.ts). The plant has two fillers, A and B; a missing one reads "—".
 *
 * The yogurt line's (phase 17, yogurtRows.ts): the product and the next shift's (stage 11), the heat treatment's mode,
 * its clean and its steam (12), each fermentation tank (13), and the buffer's product, changeover and set-mix wait (14);
 * and Line P8's (phase 18, p8Rows.ts): what it does, its batch, the last fill, the rejects, the seal, the HEPA cabin,
 * the SIP and swab, the next seal test and the magazines (15); and the cold chain's (phase 19, coldChainRows.ts): the
 * trays and the pallet building, the warm room's pH queue, the chiller, the cold room, the next release, the reefers (16).
 *
 * The condensed milk line's (phase 32, scmRows.ts): the raw milk, the syrup and the two silos (17); the evaporator, its
 * sugar ratio, its effects, its next clean and its steam (18); the flash cooler, the lactose that must settle and the
 * crystals (19); each crystallizing tank (20); the canning line, its batch, the Elmar filler and the last fill, the
 * rejects, the Angelus seamer, its last teardown and next checks, the cans and lids (21); the trays, the store's places,
 * the next release and the dock (22).
 */
export const PANEL_STATE_ROWS: Readonly<Partial<Record<StageId, readonly PanelStateRow[]>>> = {
  4: fromLiquid(LIQUID_STATE_ROWS[4]),
  6: [...fromLiquid(LIQUID_STATE_ROWS[6]), { key: 'sterileAir', label: msg('Sterile air'), read: sterileAirText }],
  7: NAMES.map((name, index) => ({ key: `filler${name}`, label: `Filler ${name}`, read: (snapshot) => fillerText(snapshot.packs?.fillers[index]) })),
  8: [
    ...NAMES.map((name, index) => ({ key: `packer${name}`, label: `Tray packer, line ${name}`, read: (snapshot: Snapshot) => packerText(snapshot.packs?.packaging.lanes[index]) })),
    ...NAMES.map((name, index) => ({
      key: `pallet${name}`,
      label: `Pallet on line ${name}`,
      read: (snapshot: Snapshot) => palletText(snapshot.packs?.packaging.lanes[index], traysPerPallet(snapshot)),
    })),
    { key: 'lastPallet', label: msg('Newest pallet'), read: (snapshot) => (snapshot.packs ? lastPalletText(snapshot.packs) : { text: '—', status: 'idle' }) },
    { key: 'lastSscc', label: msg('Its SSCC'), read: (snapshot) => (snapshot.packs ? lastSsccText(snapshot.packs) : { text: '—', status: 'idle' }) },
  ],
  10: [
    { key: 'nextPick', label: msg('Next pick'), read: (snapshot) => (snapshot.packs ? nextPickText(snapshot.packs.warehouse) : { text: '—', status: 'idle' }) },
    { key: 'dock', label: msg('Dock'), read: (snapshot) => (snapshot.packs ? dockText(snapshot.packs.warehouse) : { text: '—', status: 'idle' }) },
  ],
  11: [
    { key: 'product', label: msg('Product'), read: (snapshot) => productText(yogurtOf(snapshot)) },
    { key: 'nextProduct', label: msg('Next shift'), read: (snapshot) => nextProductText(yogurtOf(snapshot)) },
  ],
  12: [
    { key: 'heatMode', label: msg('Mode'), read: (snapshot) => heatModeText(yogurtOf(snapshot)) },
    { key: 'heatCleaning', label: msg('Cleaning step'), read: (snapshot) => heatCleaningText(yogurtOf(snapshot)) },
    { key: 'steam', label: msg('Steam'), read: (snapshot) => steamText(yogurtOf(snapshot)) },
  ],
  13: TANK_NUMBERS.map((n) => ({
    key: `tank${n}`,
    label: `Tank ${n}`,
    read: (snapshot: Snapshot) => tankText(yogurtOf(snapshot)?.ferment.tanks[n - 1], snapshot.timeS),
  })),
  14: [
    { key: 'bufferProduct', label: msg('In the buffer'), read: (snapshot) => bufferProductText(yogurtOf(snapshot)) },
    { key: 'changeover', label: msg('Changeover'), read: (snapshot) => changeoverText(yogurtOf(snapshot)) },
    { key: 'setWait', label: msg('Set mix waited'), read: (snapshot) => setWaitText(yogurtOf(snapshot)) },
  ],
  15: [
    { key: 'p8State', label: msg('Line P8'), read: (snapshot) => p8StateText(p8Of(snapshot)) },
    { key: 'p8Batch', label: msg('Batch'), read: (snapshot) => p8BatchText(p8Of(snapshot)) },
    { key: 'p8Fill', label: msg('Last fill'), read: (snapshot) => p8FillText(p8Of(snapshot)) },
    { key: 'p8Rejects', label: msg('Rejects'), read: (snapshot) => p8RejectsText(p8Of(snapshot)) },
    { key: 'p8Seal', label: msg('Seal'), read: (snapshot) => p8SealText(p8Of(snapshot)) },
    { key: 'p8Hepa', label: msg('HEPA cabin'), read: (snapshot) => p8HepaText(p8Of(snapshot)) },
    { key: 'p8Hygiene', label: msg('SIP and swab'), read: (snapshot) => p8HygieneText(p8Of(snapshot)) },
    { key: 'p8SealTest', label: msg('Next seal test'), read: (snapshot) => p8SealTestText(p8Of(snapshot), snapshot.timeS) },
    { key: 'p8Magazines', label: msg('Magazines'), read: (snapshot) => p8MagazinesText(p8Of(snapshot)) },
  ],
  16: [
    { key: 'trays', label: msg('Trays and pallet'), read: (snapshot) => traysText(coldChainOf(snapshot)) },
    { key: 'warmRoom', label: msg('Warm room'), read: (snapshot) => warmRoomText(coldChainOf(snapshot)) },
    { key: 'chiller', label: msg('Blast chiller'), read: (snapshot) => chillerText(coldChainOf(snapshot)) },
    { key: 'coldRoom', label: msg('Cold room'), read: (snapshot) => coldRoomText(coldChainOf(snapshot)) },
    { key: 'release', label: msg('Next release'), read: (snapshot) => releaseText(coldChainOf(snapshot), snapshot.timeS) },
    { key: 'reefers', label: msg('Reefers'), read: (snapshot) => reefersText(coldChainOf(snapshot), snapshot.timeS) },
  ],
  17: [
    { key: 'scmRawMilk', label: msg('Raw milk drawn'), read: (snapshot) => scmRawMilkText(scmOf(snapshot)) },
    { key: 'scmSyrup', label: msg('Syrup'), read: (snapshot) => scmSyrupText(scmOf(snapshot)) },
    { key: 'scmMilkSilo', label: msg('In the milk silo'), read: (snapshot) => scmMilkSiloText(scmOf(snapshot)) },
    { key: 'scmSugarSilo', label: msg('In the sugar silo'), read: (snapshot) => scmSugarSiloText(scmOf(snapshot)) },
  ],
  18: [
    { key: 'scmEvaporator', label: msg('Evaporator'), read: (snapshot) => scmEvaporatorText(scmOf(snapshot)) },
    { key: 'scmRatio', label: msg('Sugar ratio'), read: (snapshot) => scmRatioText(scmOf(snapshot)) },
    { key: 'scmEffects', label: msg('Total solids by effect'), read: (snapshot) => scmEffectsText(scmOf(snapshot)) },
    { key: 'scmNextClean', label: msg('Next clean'), read: (snapshot) => scmNextCleanText(scmOf(snapshot)) },
    { key: 'scmSteam', label: msg('Steam'), read: (snapshot) => scmSteamText(scmOf(snapshot)) },
  ],
  19: [
    { key: 'scmFlash', label: msg('Flash cooler'), read: (snapshot) => scmFlashText(scmOf(snapshot)) },
    { key: 'scmLactose', label: msg('Lactose that must settle'), read: (snapshot) => scmLactoseText(scmOf(snapshot)) },
    { key: 'scmSmooth', label: msg('Its crystals'), read: (snapshot) => scmSmoothText(scmOf(snapshot)) },
  ],
  20: SCM_TANK_NUMBERS.map((n) => ({
    key: `scmTank${n}`,
    label: `Tank ${n}`,
    read: (snapshot: Snapshot) => scmTankText(scmOf(snapshot)?.tanks[n - 1], snapshot.timeS),
  })),
  21: [
    { key: 'scmCanning', label: msg('Canning line'), read: (snapshot) => scmCanningText(scmOf(snapshot)?.canning) },
    { key: 'scmBatch', label: msg('Batch'), read: (snapshot) => scmBatchText(scmOf(snapshot)?.canning) },
    { key: 'scmFiller', label: msg('Elmar filler'), read: (snapshot) => scmFillerText(scmOf(snapshot)?.canning) },
    { key: 'scmFill', label: msg('Last fill'), read: (snapshot) => scmFillText(scmOf(snapshot)?.canning) },
    { key: 'scmRejects', label: msg('Rejects'), read: (snapshot) => scmRejectsText(scmOf(snapshot)?.canning) },
    { key: 'scmSeamer', label: msg('Angelus seamer'), read: (snapshot) => scmSeamerText(scmOf(snapshot)?.canning) },
    { key: 'scmTeardown', label: msg('Last seam teardown'), read: (snapshot) => scmTeardownText(scmOf(snapshot)?.canning) },
    { key: 'scmSeamChecks', label: msg('Next seam checks'), read: (snapshot) => scmSeamChecksText(scmOf(snapshot)?.canning, snapshot.timeS) },
    { key: 'scmSupply', label: msg('Cans and lids'), read: (snapshot) => scmSupplyText(scmOf(snapshot)?.canning) },
  ],
  22: [
    { key: 'scmTrays', label: msg('Trays and pallet'), read: (snapshot) => scmTraysText(scmOf(snapshot)) },
    { key: 'scmPlaces', label: msg('In the store'), read: (snapshot) => scmPlacesText(scmOf(snapshot)) },
    { key: 'scmRelease', label: msg('Next release'), read: (snapshot) => scmReleaseText(scmOf(snapshot), snapshot.timeS) },
    { key: 'scmTruck', label: msg('Trucks'), read: (snapshot) => scmTruckText(scmOf(snapshot), snapshot.timeS) },
  ],
};

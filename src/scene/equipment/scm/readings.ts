// What the condensed milk line shows, read off the snapshot (contracts v13, Snapshot.scm): the words and the values on its
// labels, its lamps, and how full its tanks are. A snapshot without the line (an older sim) reads as undefined, and the
// hall stands still.
import { msg, t, tr } from '../../../i18n';
import { sToH, type ScmCanningState, type ScmEvaporatorMode, type ScmSnapshot, type ScmTank, type ScmTankState, type Snapshot } from '../../../contracts';
import type { LampStatus } from '../../theme';
import { labelValue } from '../liquid/readings';

/** The condensed milk part of a snapshot, or undefined for an older one. */
export const scmOf = (snapshot: Snapshot): ScmSnapshot | undefined => (snapshot as Partial<Snapshot>).scm;

/** `part` of `whole`, 0–1. */
export const fracOf = (part: number, whole: number): number => (whole > 0 ? Math.min(1, Math.max(0, part / whole)) : 0);

/** What the evaporator's label says when it does not send condensed milk on. */
const MODE_TEXT: Readonly<Record<Exclude<ScmEvaporatorMode, 'production'>, string>> = {
  starting: msg('starting'),
  recirculating: msg('held back'),
  standby: msg('standing by'),
  cleaning: msg('cleaning'),
};
export const evaporatorText = ({ evaporator }: ScmSnapshot): string => (evaporator.mode === 'production' ? t`${labelValue(evaporator.solidsPct, 1, '%')} solids` : tr(MODE_TEXT[evaporator.mode]));
/** The density meter's lamp: green forward, amber in a start or a clean, red while the milk is held back, dark standing by. */
export const forwardLamp = (mode: ScmEvaporatorMode): LampStatus | 'off' => (({ production: 'ok', starting: 'warn', recirculating: 'bad', standby: 'off', cleaning: 'warn' }) as const)[mode];

const TANK_TEXT: Readonly<Record<ScmTankState, string>> = {
  empty: msg('empty'),
  filling: msg('filling'),
  crystallizing: msg('crystallizing'),
  ready: msg('ready'),
  emptying: msg('to the filler'),
  cleaning: msg('rinsing'),
};
export const tankText = (tank: ScmTank): string => tr(TANK_TEXT[tank.state]);
/** A crystallizing tank's lamp: green for the filler, amber while its crystals grow or it is rinsed, dark empty. */
export const tankLamp = (state: ScmTankState): LampStatus | 'off' => (state === 'ready' || state === 'emptying' ? 'ok' : state === 'empty' ? 'off' : 'warn');
/** Whether its agitator turns: as long as it holds condensed milk, or the seed would settle. */
export const tankStirs = (tank: ScmTank): boolean => tank.levelKg > 0;
/** How far its lactose has crystallized, for the ring on its label; null while it holds nothing. */
export const crystalRing = (tank: ScmTank): number | null => (tank.levelKg > 0 ? fracOf(tank.crystallizedPct, 100) : null);

/** What the canning line's machines say while they do not run. */
export function canningText({ canning }: ScmSnapshot, running: string): string {
  if (canning.state === 'running') return running;
  if (canning.state === 'cleaning') return tr('cleaning');
  if (canning.state === 'starved') return tr('waiting for a tank');
  return canning.stopReason === 'seam' ? tr('stopped: seams') : canning.stopReason === 'lids' ? tr('out of lids') : tr('out of cans');
}
/** The canning line's stack light: green running, amber waiting or cleaning, red stopped. */
export const canningLamp = (state: ScmCanningState): LampStatus => (({ running: 'ok', starved: 'warn', cleaning: 'warn', stopped: 'bad' }) as const)[state];

export const rejectedCans = ({ canning }: ScmSnapshot): number => canning.rejects.underFill + canning.rejects.overFill;
/** The smallest overlap of the last teardown, the one that counts. */
export const leastOverlapPct = ({ canning }: ScmSnapshot): number | undefined => (canning.seamer.seams.length > 0 ? Math.min(...canning.seamer.seams.map((seam) => seam.overlapPct)) : undefined);

/** Hours until the store's next batch is released; undefined when none is on hold. */
export function nextReleaseH({ store }: ScmSnapshot, timeS: number): number | undefined {
  const next = store.batches.flatMap((batch) => (batch.state === 'hold' && batch.releaseS !== null ? [batch.releaseS] : []));
  return next.length > 0 ? sToH(Math.max(0, Math.min(...next) - timeS)) : undefined;
}

export function truckText({ store }: ScmSnapshot): string {
  if (!store.truck) return tr('no truck');
  return store.truck.state === 'arriving' ? tr('truck backing in') : t`${store.truck.pallets} of ${store.truck.load} pallets`;
}

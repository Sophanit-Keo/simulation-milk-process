// What the condensed milk stages' panels hold beside the rows (phase 32): the cans' fill-weight histogram in words
// (src/ui/fillHistogram.ts) and the batch list of the can store (src/ui/scmBatchList.ts).
import { describe, expect, it } from 'vitest';
import { dayToS, hToS, type ScmCanningSnapshot, type ScmStoreBatch } from '../../src/contracts';
import { canHistogramSummary, FILL_SOURCES } from '../../src/ui/fillHistogram';
import { scmBatchLines, scmBatchStateText } from '../../src/ui/scmBatchList';
import { plantConfig } from '../helpers/plantConfig';
import { plantAt, startScm } from '../helpers/scmRun';

const OPEN_S = plantConfig.clock.startTimeS;
const opening = plantAt(startScm());
const weighed = (counts: number[]): ScmCanningSnapshot => ({ ...opening.scm.canning, fillHistogram: { ...opening.scm.canning.fillHistogram, counts } });
const bins = (at: Record<number, number>): number[] => opening.scm.canning.fillHistogram.counts.map((_, i) => at[i] ?? 0);

describe('the fill-weight histogram', () => {
  it('stands in the cups\' stage and in the cans\', each with its own checkweigher\'s limits', () => {
    expect(Object.keys(FILL_SOURCES)).toEqual(['15', '21']);
    expect(FILL_SOURCES[15]?.limits).toMatchObject({ noun: 'cups', underBelowG: 120.5, targetG: 127, overAboveG: 135 });
    expect(FILL_SOURCES[21]?.limits).toMatchObject({ noun: 'cans', underBelowG: 385, targetG: 398, overAboveG: 411 });
  });

  it('sums the batch\'s cans in words', () => {
    // Bins of 1 g from 382 g: bin 1 is 383–384 g, under the limit; bin 15 is 397–398 g and bin 16 398–399 g.
    expect(canHistogramSummary(weighed(bins({ 1: 2, 15: 10, 16: 10 })))).toBe('this batch: 22 cans, mean 396.7 g, 2 outside 385–411 g');
    expect(canHistogramSummary(weighed(bins({})))).toBe('this batch: no cans weighed yet');
    expect(canHistogramSummary(undefined)).toBe('No fill weights yet');
  });

  it('reads the running batch from the snapshot: 398 g on average, the light cans outside the limits', () => {
    const run = startScm();
    run.runTo(hToS(1));
    const snap = plantAt(run);
    expect(canHistogramSummary(snap.scm.canning)).toMatch(/^SCM-008-1: 12,(586|600) cans, mean 398\.0 g, \d+ outside 385–411 g$/);
    const weights = FILL_SOURCES[21]?.read(snap);
    expect(weights?.batch).toBe('SCM-008-1');
    expect(weights?.histogram.counts).toHaveLength(32);
  });
});

describe('the can store\'s batch list', () => {
  const batch = (code: string, state: ScmStoreBatch['state'], releaseInH: number | null): ScmStoreBatch => ({
    code,
    state,
    cans: 100_738,
    pallets: 44,
    releaseS: releaseInH === null ? null : OPEN_S + hToS(releaseInH),
  });

  it('says where a batch stands', () => {
    expect(scmBatchStateText(batch('SCM-002-3', 'released', -1), OPEN_S)).toBe('released to ship');
    expect(scmBatchStateText(batch('SCM-003-1', 'hold', 8), OPEN_S)).toBe('on hold, plates read in 8 h 00 min');
    expect(scmBatchStateText(batch('SCM-003-1', 'hold', null), OPEN_S)).toBe('on hold');
    expect(scmBatchStateText(batch('SCM-008-1', 'open', null), OPEN_S)).toBe('being filled');
  });

  it('opens with the released batch, the next four to be read, one line for the other eleven', () => {
    const lines = scmBatchLines(opening.scm.store.batches, opening.timeS);
    expect(lines.map((line) => line.code)).toEqual(['SCM-002-3', 'SCM-003-1', 'SCM-003-2', 'SCM-003-3', 'SCM-004-1', 'more']);
    expect(lines[0]).toEqual({ code: 'SCM-002-3', head: 'SCM-002-3 · 88,144 cans', detail: '39 pallets · released to ship' });
    expect(lines[1]?.detail).toBe('44 pallets · on hold, plates read in 8 h 00 min');
    expect(lines[5]).toEqual({ code: 'more', head: '11 more on hold · 1,057,742 cans', detail: '464 pallets · SCM-004-2 to SCM-007-3' });
    // Together they are every pallet of the store.
    const pallets = opening.scm.store.batches.reduce((sum, one) => sum + one.pallets, 0);
    expect(pallets).toBe(opening.scm.store.palletsHeld + opening.scm.store.palletsReleased);
  });

  it('adds the batch being filled at the end, and needs no line for the rest when four or fewer are held', () => {
    const few = [batch('A', 'released', -1), batch('B', 'hold', 1), batch('C', 'hold', 9), batch('D', 'open', null)];
    expect(scmBatchLines(few, OPEN_S).map((line) => line.code)).toEqual(['A', 'B', 'C', 'D']);
    const five = Array.from({ length: 5 }, (_, i) => batch(`H${i}`, 'hold', i + 1));
    expect(scmBatchLines(five, OPEN_S).at(-1)).toEqual({ code: 'more', head: '1 more on hold · 100,738 cans', detail: '44 pallets · H4' });
    expect(scmBatchLines([], OPEN_S)).toEqual([]);
  });

  it('follows the live store: a batch released after its five days, the shift\'s batch being filled', () => {
    const run = startScm();
    run.runTo(hToS(8.5), undefined, 1);
    const snap = plantAt(run);
    const lines = scmBatchLines(snap.scm.store.batches, snap.timeS);
    expect(lines.find((line) => line.code === 'SCM-003-1')?.detail).toMatch(/^\d+ pallets · released to ship$/);
    expect(lines.at(-1)?.head).toMatch(/^SCM-008-2 · [\d,]+ cans$/);
    expect(lines.at(-1)?.detail).toMatch(/being filled$/);
    // The held batch's plates are read five days after its shift ended.
    expect(snap.scm.store.batches.find((one) => one.code === 'SCM-008-1')?.releaseS).toBeCloseTo(OPEN_S + hToS(8) + dayToS(plantConfig.scm.store.holdDays), 6);
  });
});

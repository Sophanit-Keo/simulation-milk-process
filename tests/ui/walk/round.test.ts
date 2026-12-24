// The QA round's book-keeping (phase 33, D41): what was found, what comes next, and the counts of the report.
import { describe, expect, it } from 'vitest';
import { CHECKS, type CheckReading, type Verdict } from '../../../src/ui/walk/checks';
import { createRound } from '../../../src/ui/walk/round';

const reads = (verdict: Verdict | null, label = 'x'): CheckReading => ({ label, value: '1', limit: 'at most 0', verdict });

describe('the round', () => {
  it('begins at the raw milk and goes on in the order of the lines', () => {
    const round = createRound();
    const order: string[] = [];
    for (let check = round.next(); check; check = round.next()) {
      order.push(check.id);
      round.record(check, [reads('ok')], 0);
    }
    expect(order).toEqual(CHECKS.map((check) => check.id));
    expect(round.next()).toBeNull();
  });

  it('goes on from the last check made, and comes round to the ones left out', () => {
    const round = createRound();
    round.record(CHECKS[24], [reads('ok')], 0);
    expect(round.next()).toBe(CHECKS[25]);
    round.record(CHECKS[25], [reads('ok')], 0);
    round.record(CHECKS[26], [reads('ok')], 0);
    expect(round.next()).toBe(CHECKS[0]);
    round.record(CHECKS[0], [reads('ok')], 0);
    round.record(CHECKS[2], [reads('ok')], 0);
    expect(round.next()).toBe(CHECKS[3]);
    for (const check of CHECKS.slice(3, 24)) round.record(check, [reads('ok')], 0);
    expect(round.next()).toBe(CHECKS[1]);
  });

  it('keeps what was out of its limits, or could not be judged, and when, and nothing of what was well', () => {
    const round = createRound();
    const result = round.record(CHECKS[4], [reads('ok', 'mode'), reads('bad', 'temperature'), reads(null, 'hold')], 630_000);
    expect(result).toEqual({ verdict: 'bad', atS: 630_000, found: [reads('bad', 'temperature')] });
    expect(round.result(CHECKS[4].id)).toBe(result);
    expect(round.record(CHECKS[5], [reads('ok'), reads('wait', 'swab')], 630_100)).toEqual({ verdict: 'ok', atS: 630_100, found: [] });
    expect(round.record(CHECKS[7], [reads('wait', 'seals'), reads(null, 'packs')], 630_200).found).toEqual([reads('wait', 'seals')]);
    expect(round.result('no-such-check')).toBeUndefined();
  });

  it('counts by verdict, over the plant and over a line; one made again counts once, as it reads now', () => {
    const round = createRound();
    round.record(CHECKS[0], [reads('bad')], 0);
    round.record(CHECKS[1], [reads('wait')], 0);
    round.record(CHECKS[26], [reads('ok')], 0);
    expect(round.counts()).toEqual({ ok: 1, bad: 1, wait: 1, done: 3, total: 27 });
    expect(round.counts('scm')).toMatchObject({ ok: 1, bad: 0, wait: 0, done: 1 });
    expect(round.counts('uht').total + round.counts('yogurt').total + round.counts('scm').total).toBe(27);
    round.record(CHECKS[0], [reads('ok')], 60);
    expect(round.counts()).toEqual({ ok: 2, bad: 0, wait: 1, done: 3, total: 27 });
  });

  it('adds up the time and the way of every walk, until a new round begins', () => {
    const round = createRound();
    round.addWalk(60, 80);
    round.addWalk(30, 45.5);
    expect([round.walkS, round.walkedM]).toEqual([90, 125.5]);
    round.record(CHECKS[7], [reads('ok')], 0);
    round.restart();
    expect([round.walkS, round.walkedM, round.counts().done]).toEqual([0, 0, 0]);
    expect(round.next()).toBe(CHECKS[0]);
  });
});

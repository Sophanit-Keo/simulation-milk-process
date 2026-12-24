// The words and the map of the QA walk's board (phase 33, D40 and D41).
import { describe, expect, it } from 'vitest';
import { CHECKS, type CheckReading } from '../../../src/ui/walk/checks';
import { spread } from '../../../src/ui/walk/plantMap';
import { createRound } from '../../../src/ui/walk/round';
import { foundText, roundText, walkText } from '../../../src/ui/walk/walkBoard';

const ok: CheckReading = { label: 'Milk', value: '4.0 °C', limit: 'at most 6 °C', verdict: 'ok' };
const bad: CheckReading = { label: 'Milk', value: '7.2 °C', limit: 'at most 6 °C', verdict: 'bad' };
const wait: CheckReading = { label: 'Faulty seals', value: '254 packs so far', limit: 'at most 0.5 %', verdict: 'wait' };

describe('the round in one line', () => {
  it('says how many checks there are, then what they found', () => {
    const round = createRound();
    expect(roundText(round)).toBe('27 checks along the three lines. Pick one to go there, or walk.');
    round.record(CHECKS[0], [ok], 0);
    expect(roundText(round)).toBe('1 of 27 checks made: 1 in its limits, 0 out of their limits.');
    round.record(CHECKS[1], [bad], 0);
    round.record(CHECKS[2], [wait], 0);
    expect(roundText(round)).toBe('3 of 27 checks made: 1 in its limits, 1 out of its limits, 1 not judged yet.');
    for (const check of CHECKS.slice(3)) round.record(check, [ok], 0);
    expect(roundText(round)).toBe('All 27 checks made: 25 in their limits, 1 out of its limits, 1 not judged yet.');
  });
});

describe('the walk in one line', () => {
  it('gives the time in the plant and the way', () => {
    expect(walkText(0, 0)).toBe('0 s in the plant, 0 m walked');
    expect(walkText(59.9, 88.4)).toBe('59 s in the plant, 88 m walked');
    expect(walkText(725, 1240.2)).toBe('12 min 5 s in the plant, 1,240 m walked');
  });
});

describe('what a check found', () => {
  it('is what was out of its limits with the limit, or what there was too little of', () => {
    expect(foundText({ found: [] })).toBe('');
    expect(foundText({ found: [bad] })).toBe('Milk 7.2 °C, at most 6 °C');
    expect(foundText({ found: [wait] })).toBe('Faulty seals 254 packs so far');
    expect(foundText({ found: [bad, bad, bad] })).toBe('Milk 7.2 °C, at most 6 °C · 2 more');
  });
});

describe('the marks on the map', () => {
  it('part when they would cover each other, and stay where they stand free', () => {
    const free = { x: 40, z: 0 };
    const moved = spread([{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 0, z: 0 }, free], 4);
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) expect(Math.hypot(moved[i].x - moved[j].x, moved[i].z - moved[j].z)).toBeGreaterThan(3.9);
    expect(moved[3]).toEqual(free);
    // None goes far from its machine.
    for (const { x, z } of moved.slice(0, 3)) expect(Math.hypot(x, z)).toBeLessThan(6);
  });
});

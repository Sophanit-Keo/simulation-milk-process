// Phase 33's number check, as phase 32's for the condensed milk line (scmSources.test.ts): D41 names every number of
// plant.json's qa block with its default and its source or "sim assumption" (ownership rule 3), and its table of the round
// is the round the walk makes.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { QA_NUMBER_KEYS, type QaConfig } from '../../src/contracts';
import { CHECKS } from '../../src/ui/walk/checks';
import { plantConfig } from '../helpers/plantConfig';

const decisions = readFileSync(new URL('../../plan/DECISIONS.md', import.meta.url), 'utf8');
const d41 = decisions.slice(decisions.indexOf('\n## D41. '));

/** The rows of the table under a heading row, each cut into its cells. */
function rowsUnder(heading: string): string[][] {
  const lines = d41.slice(d41.indexOf(heading)).split('\n');
  const end = lines.findIndex((line) => !line.startsWith('|'));
  return lines.slice(2, end).map((line) => line.split('|').slice(1, -1).map((cell) => cell.trim()));
}

describe('the QA round in the decision log (D39–D41)', () => {
  it('has its three decisions in the log, and in the table at its top', () => {
    for (const id of [39, 40, 41]) {
      expect(decisions, `D${id}'s section`).toContain(`\n## D${id}. `);
      expect(decisions, `D${id}'s row`).toContain(`\n| [D${id}](#d${id}-`);
    }
  });

  it('gives every key of plant.json\'s qa block its default and what it rests on', () => {
    const given = new Map<string, number>();
    for (const [limit, byDefault, keys, basis] of rowsUnder('| Limit | Default |')) {
      expect(basis, limit).toMatch(/Sim assumption|Regulation|Handbook|SOP|The same chapter/);
      const numbers = [...byDefault.matchAll(/[\d.,]*\d/g)].map(([text]) => Number(text.replaceAll(',', '')));
      const named = [...keys.matchAll(/`([^`]+)`/g)].map((match) => match[1] ?? '');
      expect(numbers.length, limit).toBe(named.length);
      named.forEach((key, i) => given.set(key, key.endsWith('Frac') ? numbers[i] / 100 : numbers[i]));
    }
    expect([...given.keys()].sort()).toEqual([...QA_NUMBER_KEYS].sort());
    for (const [key, value] of given) expect(value, key).toBeCloseTo(plantConfig.qa[key as keyof QaConfig], 9);
  });

  it('lists the 27 checks as the walk makes them, each at its stage', () => {
    const rows = rowsUnder('| # | Stage | Check, and where |');
    expect(rows.map(([no, stage]) => [Number(no), Number(stage)])).toEqual(CHECKS.map((check, i) => [i + 1, check.stage]));
    CHECKS.forEach((check, i) => expect(rows[i][2].startsWith(check.title), `${check.title}: ${rows[i][2]}`).toBe(true));
  });
});

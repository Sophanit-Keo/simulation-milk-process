// Phase 32's number check (process), as phase 21's for the yogurt line (yogurtSources.test.ts): every number of
// plant.json's scm block is named in the decision log's condensed milk decisions, D34–D38, with its source or "sim
// assumption" beside it (ownership rule 3). A key is named by its path, or in D37, whose table is the store's, by its
// last part.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SCM_NUMBER_KEYS } from '../../src/contracts';

const decisions = readFileSync(new URL('../../plan/DECISIONS.md', import.meta.url), 'utf8');
const section = (from: string, to?: string): string => decisions.slice(decisions.indexOf(from), to ? decisions.indexOf(to) : undefined);
/** Every word in backticks, split where a cell lists several keys. */
const named = (text: string): Set<string> =>
  new Set([...text.matchAll(/`([^`]+)`/g)].flatMap((match) => (match[1] ?? '').split(/[,\s/]+/).map((part) => part.trim())));

const scmNames = named(section('\n## D34.', '\n## D39.'));
const storeNames = named(section('\n## D37.', '\n## D38.'));

describe('the scm block\'s sources (D34–D38)', () => {
  it('has its five decisions in the log, and in the table at its top', () => {
    for (const id of [34, 35, 36, 37, 38]) {
      expect(decisions, `D${id}'s section`).toContain(`\n## D${id}. `);
      expect(decisions, `D${id}'s row`).toContain(`\n| [D${id}](#d${id}-`);
    }
  });

  it('names every key of plant.json\'s scm block', () => {
    const missing = [...SCM_NUMBER_KEYS, 'evaporator.effectsC'].filter((key) => {
      const last = key.split('.').at(-1) ?? key;
      return !scmNames.has(key) && !(key.startsWith('store.') && storeNames.has(last));
    });
    expect(missing).toEqual([]);
  });
});

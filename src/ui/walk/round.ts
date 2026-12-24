// The QA round (phase 33, D41): which checks the inspector has made, what they found and which comes next. It outlives
// the walk: whoever leaves the plant finds the round as they left it, until a new one is begun.
import type { LineId } from '../../contracts';
import { lineOfStage } from '../../contracts';
import { CHECKS, verdictOf, type Check, type CheckReading, type Verdict } from './checks';

export interface RoundResult {
  verdict: Verdict;
  /** When it was recorded, in plant time. */
  atS: number;
  /** What the verdict rests on, as the card showed it: what was out of its limits, or what there was too little of to judge; empty for a check within them. */
  found: readonly CheckReading[];
}

export interface RoundCounts {
  ok: number;
  bad: number;
  /** Recorded while the line stood or had made too little to judge. */
  wait: number;
  done: number;
  total: number;
}

export interface Round {
  /** What the check found, or undefined while it has not been made. */
  result(id: string): RoundResult | undefined;
  /** Records a check as it reads now. One made again counts as it reads the last time. */
  record(check: Check, readings: readonly CheckReading[], atS: number): RoundResult;
  /** The check to make next: the first one open after the last one recorded, round to the start; null once all are made. */
  next(): Check | null;
  counts(line?: LineId): RoundCounts;
  /** Time walked and distance, for the report. */
  addWalk(realS: number, walkedM: number): void;
  readonly walkS: number;
  readonly walkedM: number;
  restart(): void;
}

export function createRound(checks: readonly Check[] = CHECKS): Round {
  const results = new Map<string, RoundResult>();
  let last = -1;
  let walkS = 0;
  let walkedM = 0;
  return {
    result: (id) => results.get(id),
    record(check, readings, atS) {
      const verdict = verdictOf(readings);
      const result: RoundResult = { verdict, atS, found: verdict === 'ok' ? [] : readings.filter((reading) => reading.verdict === verdict) };
      results.set(check.id, result);
      last = checks.indexOf(check);
      return result;
    },
    next() {
      for (let i = 1; i <= checks.length; i++) {
        const check = checks[(last + i + checks.length) % checks.length];
        if (!results.has(check.id)) return check;
      }
      return null;
    },
    counts(line) {
      const counts: RoundCounts = { ok: 0, bad: 0, wait: 0, done: 0, total: 0 };
      for (const check of checks) {
        if (line !== undefined && lineOfStage(check.stage) !== line) continue;
        counts.total++;
        const verdict = results.get(check.id)?.verdict;
        if (!verdict) continue;
        counts[verdict]++;
        counts.done++;
      }
      return counts;
    },
    addWalk(realS, metres) {
      walkS += realS;
      walkedM += metres;
    },
    get walkS() {
      return walkS;
    },
    get walkedM() {
      return walkedM;
    },
    restart() {
      results.clear();
      last = -1;
      walkS = 0;
      walkedM = 0;
    },
  };
}

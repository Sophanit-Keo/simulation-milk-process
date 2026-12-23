// What the process flows of the yogurt line (processFlow.ts, phase 22) and the condensed milk line (scmFlow.ts, phase 32)
// share: a step and its states, the check of the file that names the steps, and how fast the track's dots run.
import type { StageId } from '../contracts';
import type { StateText } from './liquidRows';

/**
 * What the product does at a step now:
 * - 'flow': it moves through it (the track's dots run);
 * - 'hold': it is in it but stands (a tank fermenting or crystallizing, pallets in a store);
 * - 'warn' / 'bad': the step cleans, waits or warns / diverts, stops or holds product back;
 * - 'idle': nothing is in it now;
 * - 'skip': the product of this shift does not pass it (set yogurt skips the tanks and the cooler, stirred the warm
 *   room; the divert's reprocess tank while nothing diverts).
 */
export type FlowState = 'flow' | 'hold' | 'warn' | 'bad' | 'idle' | 'skip';

export const FLOW_STATES: readonly FlowState[] = ['flow', 'hold', 'warn', 'bad', 'idle', 'skip'];

/** One step as the line's file (yogurtFlow.json, scmFlow.json) gives it. */
export interface FlowStepInfo {
  id: string;
  name: string;
  does: string;
  /** A side branch off the main flow (the reprocess tank, set yogurt's route past the tanks, the sugar's way to the milk). */
  branch?: boolean;
}

/** A step's reading now. */
export type Reading = { text: string; state: FlowState };

/** One step as the panel shows it now. */
export interface FlowStepView extends FlowStepInfo, Reading {}

/** A stage's flow now: its steps, and how fast the product moves, as a share of the stage's full rate (0 when it stands). */
export interface FlowView<Stage extends StageId = StageId> {
  stage: Stage;
  steps: FlowStepView[];
  rateFrac: number;
}

/** Checks a line's flow file: each of its stages once, its steps with ids unique in it, a name and a sentence. */
export function parseFlow<Stage extends StageId>(json: unknown, file: string, stages: readonly Stage[], kind: string): ReadonlyMap<Stage, readonly FlowStepInfo[]> {
  const list = (json as { stages?: unknown })?.stages;
  if (!Array.isArray(list)) throw new Error(`${file} needs a "stages" list`);
  const out = new Map<Stage, FlowStepInfo[]>();
  for (const [index, raw] of list.entries()) {
    const entry = raw as { stage?: unknown; steps?: unknown };
    const where = `${file} entry ${index + 1}`;
    if (!stages.includes(entry.stage as Stage)) throw new Error(`${where}: ${String(entry.stage)} is not a ${kind} stage`);
    const stage = entry.stage as Stage;
    if (out.has(stage)) throw new Error(`${where}: stage ${stage} appears twice`);
    if (!Array.isArray(entry.steps) || entry.steps.length === 0) throw new Error(`${where}: needs steps`);
    const ids = new Set<string>();
    const steps = (entry.steps as Partial<FlowStepInfo>[]).map((step, i): FlowStepInfo => {
      if (!step.id?.trim() || !step.name?.trim() || !step.does?.trim()) throw new Error(`${where}, step ${i + 1}: needs an id, a name and what it does`);
      if (ids.has(step.id)) throw new Error(`${where}: step "${step.id}" appears twice`);
      ids.add(step.id);
      return { id: step.id, name: step.name, does: step.does, ...(step.branch ? { branch: true } : {}) };
    });
    out.set(stage, steps);
  }
  for (const stage of stages) if (!out.has(stage)) throw new Error(`${file} has no stage ${stage}`);
  return out;
}

/** A StateText's status as a step's state: 'ok' moves the product, unless the step only holds it. */
export const fromStatus = (status: StateText['status'], moving: FlowState = 'flow'): FlowState => (status === 'ok' ? moving : status);

/** A share of the full rate as the track takes it: at most half as fast again. */
export const flowRate = (frac: number): number => Math.max(0, Math.min(1.5, frac));

/**
 * Seconds a dot takes to move one dash (10 px) along the track: 1.6 s at the stage's full rate, slower as the flow
 * falls, at most 6 s; 0 where nothing moves.
 */
export function dotPeriodS(rateFrac: number): number {
  return rateFrac > 0 ? Math.min(6, 1.6 / Math.max(rateFrac, 1.6 / 6)) : 0;
}

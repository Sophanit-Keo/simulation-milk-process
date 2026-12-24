// Drives the condensed milk line's model (src/sim/scm/scmLine.ts) on its own, step by step, without the clock or the
// other lines, which it needs nothing of (D34): for runs of many sim days, and for its totals.
import { SCM_STAGE_IDS, type LogKind, type PlantConfig, type ScmSnapshot, type Snapshot } from '../../src/contracts';
import { createSim } from '../../src/sim';
import type { Setpoints } from '../../src/sim/core';
import { createScmLine, type ScmLine, type ScmLineOptions } from '../../src/sim/scm/scmLine';
import type { ScmView } from '../../src/sim/scm/view';
import { defaultSetpoints } from './liquidRun';
import { plantConfig } from './plantConfig';

export interface ScmRun {
  readonly line: ScmLine;
  /** Live set points; change them between runs, as a setSetpoint command would. */
  readonly setpoints: Setpoints;
  /** Every entry the line wrote, oldest first, `atS` from the opening. */
  readonly log: { atS: number; kind: LogKind; message: string }[];
  /** Sim seconds since the opening. */
  readonly atS: number;
  view(): ScmView;
  scm(): ScmSnapshot;
  /** Runs whole steps of dtS until toS after the opening, calling `each` after every step. */
  runTo(toS: number, each?: (atS: number) => void, dtS?: number): void;
  /** When the entry that matches was written, from the opening; fails if none was. */
  when(message: RegExp): number;
}

export function startScm(options: ScmLineOptions = {}, config: PlantConfig = plantConfig): ScmRun {
  const openS = config.clock.startTimeS;
  const line = createScmLine(config, openS, options);
  const setpoints = defaultSetpoints(config);
  const log: ScmRun['log'] = [];
  let atS = 0;
  return {
    line,
    setpoints,
    log,
    get atS() {
      return atS;
    },
    view: () => line.view(setpoints, openS + atS),
    scm: () => line.view(setpoints, openS + atS).scm,
    runTo(toS, each, dtS = 1) {
      while (atS < toS - 1e-6) {
        atS += dtS;
        line.step(dtS, openS + atS, setpoints, (timeS, kind, message) => log.push({ atS: timeS - openS, kind, message }));
        each?.(atS);
      }
    },
    when(message) {
      const entry = log.find((one) => message.test(one.message));
      if (!entry) throw new Error(`no log entry ${message}`);
      return entry.atS;
    },
  };
}

/** The plant's opening snapshot with the condensed milk line, its stages and the clock as this run has them now. */
export function plantAt(run: ScmRun, config: PlantConfig = plantConfig): Snapshot {
  const opening = createSim(config).snapshot();
  const { scm, values, statuses } = run.view();
  const stages = { ...opening.stages };
  for (const id of SCM_STAGE_IDS) stages[id] = { id, status: statuses[id], values: values[id] };
  return { ...opening, timeS: opening.timeS + run.atS, stages, scm };
}

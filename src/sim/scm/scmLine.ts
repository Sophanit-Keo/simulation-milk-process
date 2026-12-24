// The sweetened condensed milk line live (phase 32, D34–D37): milk, sugar, evaporator, flash cooler and crystallizing
// tanks (process.ts), the Elmar filler and Angelus seamer (canning.ts) and the can store (store.ts). It runs last in the
// core's step, after the UHT and the yogurt lines', queues no events and draws from a stream of its own, so their steps,
// draws and numbers stay as they were (D34, as D25 for the yogurt line). It shares nothing with them but the clock: it
// has its own milk silo and tanker lane, its own store and its own dock.
import type { PlantConfig, ScmSnapshot } from '../../contracts';
import type { Setpoints } from '../core';
import type { LogWriter } from '../log';
import { createRng, type Rng } from '../rng';
import { createScmCanning, type ScmCanning, type ScmCanningConditions } from './canning';
import { createScmProcess, type ScmProcess } from './process';
import { createScmStore, type ScmStore } from './store';
import { scmView, type ScmView } from './view';

export interface ScmLine {
  /** One fixed step of dtS ending at timeS. */
  step(dtS: number, timeS: number, setpoints: Readonly<Setpoints>, log: LogWriter): void;
  view(setpoints: Readonly<Setpoints>, timeS: number): ScmView;
  /** The three parts, for their totals. */
  readonly process: ScmProcess;
  readonly canning: ScmCanning;
  readonly store: ScmStore;
}

/** The line's seed: plant.json's, mixed so its stream never runs in step with another line's. */
export const scmSeed = (seed: number): number => Math.imul(seed ^ 0x53434d01, 0xc2b2ae35) >>> 0;

export interface ScmLineOptions {
  /** Every random draw of the line (fill weights, light cans, seams); defaults to its own stream from plant.json's seed. */
  rng?: Rng;
  /** The seaming rolls' setting in place of plant.json's, for tests. */
  conditions?: Partial<ScmCanningConditions>;
  /** Open the store as the last days left it (the default), or empty, for tests. */
  storeHistory?: boolean;
}

export function createScmLine(config: PlantConfig, openS: number, options: ScmLineOptions = {}): ScmLine {
  const process = createScmProcess(config, openS);
  const canning = createScmCanning(config, openS, options.rng ?? createRng(scmSeed(config.seed)), options.conditions);
  const store = createScmStore(config, openS, { history: options.storeHistory });
  return {
    step(dtS, timeS, setpoints, log) {
      process.step(dtS, timeS, setpoints, log);
      canning.step({ dtS, timeS, rateCansPerH: setpoints.scmRateCansPerH, tanks: process, log });
      store.step(timeS, canning.drain(), log);
    },
    view(setpoints, timeS) {
      const upstream = process.view(setpoints, timeS);
      const feed = process.feed();
      const cans = canning.view(timeS, setpoints.scmRateCansPerH, feed);
      const storeView = store.view();
      const scm: ScmSnapshot = {
        ...upstream,
        canning: cans,
        store: storeView,
        kpis: {
          scmKgPerH: upstream.evaporator.scmKgPerH,
          sugarRatioPct: upstream.evaporator.sugarRatioPct,
          crystalUm: feed.crystalUm,
          cansPerH: cans.cansPerH,
          cansMade: cans.cansMade,
          palletsHeld: storeView.palletsHeld,
          trucksShipped: storeView.trucksShipped,
        },
      };
      return scmView(config, setpoints, scm);
    },
    process,
    canning,
    store,
  };
}

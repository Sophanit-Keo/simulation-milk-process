import type { Command } from './commands';
import type { Snapshot } from './snapshot';

/** Implemented by src/sim (createSim, createMockSim). */
export interface Sim {
  /** Advance by one frame of real time; the sim turns it into fixed sim steps and due events. */
  step(realDtS: number): void;
  dispatch(command: Command): void;
  snapshot(): Snapshot;
}

/**
 * Implemented by src/scene: createWorld(host, bus, options). Emits and reacts to selectStage on the bus, and to the QA
 * walk's events (phase 33), whose keys and position it shares with the HUD through options.walk (walk.ts).
 */
export interface World {
  update(snapshot: Snapshot, realDtS: number): void;
  render(): void;
  dispose(): void;
}

/**
 * Implemented by src/ui: createHud(root, dispatch, bus, stages). Updated about 4 times a second (plan 07).
 * Emits and reacts to selectStage on the bus; stages come from parseStages(src/data/stages.json).
 */
export interface Hud {
  update(snapshot: Snapshot): void;
  /** Every frame, before the 3D view's update: what must keep up with the QA walk, its keys and its map (phase 33). */
  frame(): void;
  dispose(): void;
}

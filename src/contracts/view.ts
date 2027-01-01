import type { GuideId } from './guide';
import type { StageId } from './stages';
import type { WalkCamera, WalkSample } from './walk';

/** UI ↔ 3D view. View events never reach the sim. */
export type ViewEvent =
  | { type: 'selectStage'; stage: StageId }
  /** Back to the whole plant: no stage selected, the camera at the overview (the preview's "Whole plant"). */
  | { type: 'overview' }
  | { type: 'selectBatch'; batchId: number }
  /** A tour begins or ends; with `guide` it is Vina's or Dara's (phase 35, guide.ts): the 3D view brings that one in. */
  | { type: 'tour'; on: true; guide?: GuideId }
  | { type: 'tour'; on: false }
  /**
   * The QA walk (phase 33, D39): the inspector comes into the plant, a few steps from the machine `by`, or leaves it.
   * Without `by` they come in where they were left, and the first time by the milk reception.
   */
  | { type: 'walk'; on: true; by?: string }
  | { type: 'walk'; on: false }
  | { type: 'walkCamera'; camera: WalkCamera }
  /** The machine the way leads to, or null for none; with `go` the inspector walks there without a key held. */
  | { type: 'walkGoal'; machine: string | null; go: boolean }
  /** From the 3D view: the inspector has walked up to the machine by themselves, or the viewer clicked one in reach. */
  | { type: 'walkArrived'; machine: string }
  /** The inspector looks at a machine, with a sample in the hand for a check on a product; null when they are done. */
  | { type: 'inspect'; machine: string | null; sample: WalkSample | null };

export type ViewListener = (event: ViewEvent) => void;

/**
 * The one channel between `ui` and `scene` (contracts v1): a rail click and a 3D click both emit
 * selectStage, and both sides react to it, so they always agree on the selected stage.
 */
export interface ViewBus {
  emit(event: ViewEvent): void;
  /** Returns a function that removes the listener. */
  on(listener: ViewListener): () => void;
}

export function createViewBus(): ViewBus {
  const listeners = new Set<ViewListener>();
  return {
    emit(event) {
      // A copy, so a listener that unsubscribes while handling the event doesn't skip the next one.
      for (const listener of [...listeners]) listener(event);
    },
    on(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

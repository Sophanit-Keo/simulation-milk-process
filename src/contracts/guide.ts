import type { StageId } from './stages';

/**
 * The tour guide (phase 35, D45–D47): what `ui` and `scene` share while a guide shows the plant. `ui` has the words and
 * the voice, `scene` the body and the camera. Like the QA walk's link (walk.ts) it is two plain objects made once
 * (createGuideLink), read and written every frame, so a frame allocates nothing; and like the walk it only looks: nothing
 * of it reaches the sim. That a tour begins or ends, and who leads it, goes over the view bus (view.ts: `tour`).
 */

/** Who can lead a tour: Vina, a girl (phase 36, D49), or Dara, a boy. In the order in which they are offered. */
export const GUIDE_IDS = ['vina', 'dara'] as const;
export type GuideId = (typeof GUIDE_IDS)[number];

/** What the guide does: listens, talks, or greets with the sampeah (palms together and a small bow). */
export type GuideDoing = 'rest' | 'talk' | 'greet';

/** What the guide says and does now, as `ui` writes it. */
export interface GuideCue {
  /** Counts up with every stop the guide is sent to, so the same stage twice in a row is seen as two; 0 before the first. */
  stop: number;
  stage: StageId | null;
  doing: GuideDoing;
  /** The machine the talk is about: the guide goes to it and shows it, and the camera too. Null keeps the one before. */
  machineId: string | null;
  /**
   * The machine that the camera shows near to while the guide talks on out of the picture (phase 37, D54), once they have shown
   * the one the talk is about; null while the picture is the guide's.
   */
  closeUp: string | null;
  /** How far the mouth is open: 0 shut, 1 wide open. */
  mouth: number;
  /** What of the 3D view the screen's cards cover, in CSS pixels from each edge: the guide is shown in what they leave free. */
  coveredPx: { top: number; right: number; bottom: number; left: number };
  /** How much of its top corners a scenario's note and the view's buttons take: the machine's label keeps clear of them. */
  cornersPx: { left: { width: number; height: number }; right: { width: number; height: number } };
  /** Counts up when the viewer, who had taken the camera, gives it back to the guide. */
  follow: number;
}

/** Where the guide is, as `scene` writes it. */
export interface GuideState {
  /** The stop (GuideCue.stop) at which the guide stands and faces the viewer, and may speak; 0 on the way there. */
  thereAt: number;
  /** The viewer has taken the camera, and it no longer goes with the guide. */
  viewerHas: boolean;
}

export interface GuideLink {
  readonly cue: GuideCue;
  readonly state: GuideState;
}

export function createGuideLink(): GuideLink {
  return {
    cue: {
      stop: 0,
      stage: null,
      doing: 'rest',
      machineId: null,
      closeUp: null,
      mouth: 0,
      coveredPx: { top: 0, right: 0, bottom: 0, left: 0 },
      cornersPx: { left: { width: 0, height: 0 }, right: { width: 0, height: 0 } },
      follow: 0,
    },
    state: { thereAt: 0, viewerHas: false },
  };
}

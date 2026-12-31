import type { StageId } from './stages';

/**
 * The tour guide (phase 35, D45–D47): what `ui` and `scene` share while Dara shows the plant. `ui` has his words and his
 * voice, `scene` his body and the camera. Like the QA walk's link (walk.ts) it is two plain objects made once
 * (createGuideLink), read and written every frame, so a frame allocates nothing; and like the walk it only looks: nothing
 * of it reaches the sim. That a tour begins or ends goes over the view bus (view.ts: `tour`, with `guide`).
 */

/** What he does: he listens, he talks, or he greets with the sampeah (palms together and a small bow). */
export type GuideDoing = 'rest' | 'talk' | 'greet';

/** What he says and does now, as `ui` writes it. */
export interface GuideCue {
  /** Counts up with every stop he is sent to, so the same stage twice in a row is seen as two; 0 before the first. */
  stop: number;
  stage: StageId | null;
  doing: GuideDoing;
  /** The machine he talks about: he goes to it and shows it, and the camera with him. Null keeps the one before. */
  machineId: string | null;
  /** How far his mouth is open: 0 shut, 1 wide open. */
  mouth: number;
  /** What of the 3D view the screen's cards cover, in CSS pixels from each edge: he is shown in what they leave free. */
  coveredPx: { top: number; right: number; bottom: number; left: number };
  /** How much of its top corners a scenario's note and the view's buttons take: the machine's label keeps clear of them. */
  cornersPx: { left: { width: number; height: number }; right: { width: number; height: number } };
  /** Counts up when the viewer, who had taken the camera, gives it back to him. */
  follow: number;
}

/** Where he is, as `scene` writes it. */
export interface GuideState {
  /** The stop (GuideCue.stop) at which he stands and faces the viewer, so he can speak; 0 while he is on his way. */
  thereAt: number;
  /** The viewer has taken the camera, and it no longer goes with him. */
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
      mouth: 0,
      coveredPx: { top: 0, right: 0, bottom: 0, left: 0 },
      cornersPx: { left: { width: 0, height: 0 }, right: { width: 0, height: 0 } },
      follow: 0,
    },
    state: { thereAt: 0, viewerHas: false },
  };
}

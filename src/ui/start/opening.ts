// What follows from the start screen's answers (phase 36, D50 and D51). "Start the tour" fills the screen with the plant and
// has the guide lead it; at its end the start screen comes back with the next line picked. Stopped before that, it leaves
// the viewer in the window, at the stage where they stopped. The screen may ask before the plant stands: a tour started
// then waits for it.
import { LINE_IDS, type LineId } from '../../contracts';
import { createFullView, type FullView } from '../fullView';
import { keepChosenGuide } from '../guideChoice';
import { wakePlayer } from '../voicePlayer';
import { createStartScreen, type PickedTour, type StartScreen } from './startScreen';

/** What the HUD does for it. */
export interface TourHud {
  startTour(tour: PickedTour): void;
}

export interface Opening {
  /** The page's full view, for the HUD. */
  readonly full: FullView;
  readonly screen: StartScreen;
  /** The HUD stands, for the first time or anew in another language. */
  meet(hud: TourHud): void;
  /** A tour is over: at its end, or because the viewer stopped it. */
  onTourOver(line: LineId, atEnd: boolean): void;
}

export function createOpening(app: HTMLElement): Opening {
  const full = createFullView(app);
  let hud: TourHud | null = null;
  let waiting: PickedTour | null = null;
  const leave = (): void => {
    if (full.forTour) full.leave();
  };
  const screen = createStartScreen({
    onStart(tour) {
      keepChosenGuide(tour.guide);
      wakePlayer();
      full.enter(true);
      if (hud) hud.startTour(tour);
      else waiting = tour;
    },
    onAlone: leave,
  });
  return {
    full,
    screen,
    meet(next) {
      hud = next;
      if (waiting) hud.startTour(waiting);
      waiting = null;
    },
    onTourOver(line, atEnd) {
      if (!full.forTour) return; // begun from the rail, or the viewer has gone back to the window: it ends there
      if (atEnd) screen.askTour(LINE_IDS[(LINE_IDS.indexOf(line) + 1) % LINE_IDS.length] ?? line, true);
      else leave();
    },
  };
}

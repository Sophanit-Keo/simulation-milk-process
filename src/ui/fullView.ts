// The full view (phase 33, D40): the 3D view over the whole window, as a game has it, and over the whole screen where the
// browser lets a page ask for that. The clock's controls float over it, and the picked stage's panel; the rail, the log
// and the KPI strip are put away (styles/full-view.css). The QA walk always runs in it, and a guided tour that begins on
// the start screen. The page has one, whatever HUD is built around it: another language does not end it (phase 36, D51).
export interface FullView {
  readonly on: boolean;
  /** It was opened for a tour that began on the start screen, and closes with it. */
  readonly forTour: boolean;
  /** The browser's full screen, which the full view asks for but can do without. */
  readonly screen: boolean;
  /** Whether the browser lets the page have the whole screen at all (an iPhone does not). */
  readonly canScreen: boolean;
  enter(forTour?: boolean): void;
  leave(): void;
  toggleScreen(): void;
  /** Tells the HUD of every change, until `signal` aborts. There is one HUD at a time. */
  watch(watcher: FullViewWatcher, signal: AbortSignal): void;
}

export interface FullViewWatcher {
  onChange(): void;
  /** The viewer has left the browser's full screen with its own key: whether the full view stays, in the window alone. */
  staysInWindow(): boolean;
}

/** Not in the DOM's types: Chromium has it, the other browsers do not. */
interface KeyboardLock {
  lock?(keys: readonly string[]): Promise<void>;
  unlock?(): void;
}

export function createFullView(app: HTMLElement): FullView {
  const doc = app.ownerDocument;
  const win = doc.defaultView ?? window;
  const canScreen = doc.fullscreenEnabled === true && typeof doc.documentElement.requestFullscreen === 'function';
  const keyboard = (win.navigator as Navigator & { keyboard?: KeyboardLock }).keyboard;
  // What hangs under the clock's bar keeps clear of it by its height, which depends on how many rows it takes.
  const bar = app.querySelector<HTMLElement>('.bar');
  const barSize = new ResizeObserver(() => app.style.setProperty('--bar-high', `${bar?.offsetHeight ?? 0}px`));
  let watcher: FullViewWatcher | null = null;
  let on = false;
  let forTour = false;
  let scrolledPx = 0;

  // The whole page, not the view alone: the dialogs (About, the scenario log) must open over it.
  const askForScreen = (): void => {
    if (!canScreen || doc.fullscreenElement) return;
    doc.documentElement.requestFullscreen({ navigationUI: 'hide' }).then(
      () => {
        if (!on) return giveBackScreen(); // left again before the browser had answered
        // Where the browser can, Escape closes a card or a stage first, as it does in a window; held down, it still
        // leaves the full screen. Elsewhere the browser keeps the first Escape for that.
        keyboard?.lock?.(['Escape']).catch(() => {});
      },
      () => {
        // Refused: the window is full all the same.
      },
    );
  };
  const giveBackScreen = (): void => {
    keyboard?.unlock?.();
    if (doc.fullscreenElement) doc.exitFullscreen().catch(() => {});
  };
  const set = (next: boolean, tours = false): void => {
    if (on === next) return;
    on = next;
    forTour = tours;
    if (on) {
      scrolledPx = win.scrollY;
      app.dataset.full = 'true';
      if (bar) barSize.observe(bar);
    } else {
      barSize.disconnect();
      delete app.dataset.full;
      win.scrollTo(0, scrolledPx); // on a phone the page scrolls, and the full view took its length away
    }
    watcher?.onChange();
  };

  doc.addEventListener('fullscreenchange', () => {
    if (on && !doc.fullscreenElement && !watcher?.staysInWindow()) set(false);
    else if (on) watcher?.onChange();
  });

  const view: FullView = {
    get on() {
      return on;
    },
    get forTour() {
      return forTour;
    },
    get screen() {
      return Boolean(doc.fullscreenElement);
    },
    canScreen,
    enter(tours) {
      set(true, tours);
      askForScreen();
    },
    leave() {
      set(false);
      giveBackScreen();
    },
    toggleScreen() {
      if (view.screen) giveBackScreen();
      else if (on) askForScreen();
    },
    watch(next, signal) {
      watcher = next;
      signal.addEventListener('abort', () => {
        if (watcher === next) watcher = null;
      }, { once: true });
    },
  };
  return view;
}

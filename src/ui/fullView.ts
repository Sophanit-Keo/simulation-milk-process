// The full view (phase 33, D40): the 3D view over the whole window, as a game has it, and over the whole screen where the
// browser lets a page ask for that. The clock's controls float over it, and the picked stage's panel; the rail, the log
// and the KPI strip are put away (styles/full-view.css). The QA walk always runs in it.
export interface FullView {
  readonly on: boolean;
  /** The browser's full screen, which the full view asks for but can do without. */
  readonly screen: boolean;
  /** Whether the browser lets the page have the whole screen at all (an iPhone does not). */
  readonly canScreen: boolean;
  enter(): void;
  leave(): void;
  toggleScreen(): void;
  dispose(): void;
}

export interface FullViewOptions {
  app: HTMLElement;
  onChange(): void;
  /** The viewer has left the browser's full screen with its own key: whether the full view stays, in the window alone. */
  staysInWindow(): boolean;
  signal: AbortSignal;
}

/** Not in the DOM's types: Chromium has it, the other browsers do not. */
interface KeyboardLock {
  lock?(keys: readonly string[]): Promise<void>;
  unlock?(): void;
}

export function createFullView({ app, onChange, staysInWindow, signal }: FullViewOptions): FullView {
  const doc = app.ownerDocument;
  const win = doc.defaultView ?? window;
  const canScreen = doc.fullscreenEnabled === true && typeof doc.documentElement.requestFullscreen === 'function';
  const keyboard = (win.navigator as Navigator & { keyboard?: KeyboardLock }).keyboard;
  // What hangs under the clock's bar keeps clear of it by its height, which depends on how many rows it takes.
  const bar = app.querySelector<HTMLElement>('.bar');
  const barSize = new ResizeObserver(() => app.style.setProperty('--bar-high', `${bar?.offsetHeight ?? 0}px`));
  let on = false;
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
  const set = (next: boolean): void => {
    if (on === next) return;
    on = next;
    if (on) {
      scrolledPx = win.scrollY;
      app.dataset.full = 'true';
      if (bar) barSize.observe(bar);
    } else {
      barSize.disconnect();
      delete app.dataset.full;
      win.scrollTo(0, scrolledPx); // on a phone the page scrolls, and the full view took its length away
    }
    onChange();
  };

  doc.addEventListener(
    'fullscreenchange',
    () => {
      if (on && !doc.fullscreenElement && !staysInWindow()) set(false);
      else if (on) onChange();
    },
    { signal },
  );

  const view: FullView = {
    get on() {
      return on;
    },
    get screen() {
      return Boolean(doc.fullscreenElement);
    },
    canScreen,
    enter() {
      set(true);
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
    dispose: () => view.leave(),
  };
  return view;
}

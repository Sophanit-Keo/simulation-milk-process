// The "Tour" buttons (phases 5, 20 and 32): one tour for each line, from the rail. Dara leads it (phase 35, D45): he comes
// to each stage and explains it by voice; or, for a viewer who would rather read, it shows two lines of text at each stage
// (tour.ts), as it does when his part cannot be loaded. The choice is made on the tour itself and kept in this browser.
// "Tour with Dara", over the 3D view, always calls him, for the line that is open. His part of the program and his voice
// load when he is first asked for.
import { lineOfStage, type GuideLink, type LineId, type StageId, type StageInfo, type ViewBus, type ViewEvent } from '../contracts';
import { msg, t, tr } from '../i18n';
import { el, onPress, setAttr } from './dom';
import type { GuideAt, GuideTour } from './guide/guideTour';
import type { StageRail } from './stageRail';
import { createTour, SCM_TOUR_STOP_S, TOUR_STOP_S, YOGURT_TOUR_STOP_S, type Tour } from './tour';
import { wakePlayer } from './voicePlayer';

/** Where the choice between Dara and the captions is kept. */
export const GUIDE_KEY = 'simulation-milk-process:guide';

/** The tours after the first, each through its own line's stages: the yogurt's (phase 20), the condensed milk's (phase 32). */
const LINE_TOURS: readonly { line: LineId; name: string; stopS: number }[] = [
  { line: 'yogurt', name: msg('Yogurt'), stopS: YOGURT_TOUR_STOP_S },
  { line: 'scm', name: msg('Condensed milk'), stopS: SCM_TOUR_STOP_S },
];

/** The tour that Dara leads, for the HUD that is built in another language meanwhile: he goes on in that one. */
export interface LedTour {
  line: LineId;
  at: GuideAt;
}

export interface ToursOptions {
  app: HTMLElement;
  /** The 3D view's box, where the captions and Dara's card go. */
  view: HTMLElement;
  /** The buttons over it (viewTools.ts): Dara's stands first among them. */
  tools: HTMLElement;
  railRoot: HTMLElement;
  rail: StageRail;
  bus: ViewBus;
  /** What Dara shares with the 3D view; without it the tours show their captions. */
  guide: GuideLink | undefined;
  lines: readonly LineId[];
  stagesOf(line: LineId): readonly StageInfo[];
  /** The stage on the panel, whose line Dara shows from the 3D view's button. */
  stage(): StageId | null;
  /** Dara's tour in the HUD that this one takes over from. */
  from?: LedTour | undefined;
  signal: AbortSignal;
}

export interface Tours {
  /** Dara's tour, if he leads one. */
  state(): LedTour | undefined;
  /** Four times a second; nowMs is real time (performance.now()). */
  update(nowMs: number): void;
  /** Every frame, before the 3D view's. */
  frame(nowMs: number): void;
  dispose(): void;
}

/** One line's tour: its button, its stages, and the captions. */
interface LineTour {
  line: LineId;
  stages: readonly StageInfo[];
  button: HTMLButtonElement;
  /** What the button says that it starts: Dara's tour, or the captions'. */
  titles: Readonly<Record<'guide' | 'captions', string>>;
  captions: Tour;
}

type GuideModule = typeof import('./guide/guideTour');
/** Dara's part of the program, once it has loaded. */
let loaded: GuideModule | null = null;

function wantsGuide(): boolean {
  try {
    return localStorage.getItem(GUIDE_KEY) !== 'off';
  } catch {
    return true;
  }
}
function keepGuide(on: boolean): void {
  try {
    localStorage.setItem(GUIDE_KEY, on ? 'on' : 'off');
  } catch {
    // Storage blocked: the choice lasts for this tour.
  }
}

export function createTours({ app, view, tools, railRoot, rail, bus, guide, lines, stagesOf, stage, from, signal }: ToursOptions): Tours {
  const tours: LineTour[] = [];
  /** The tour that Dara leads or, while his part still loads, will lead; and his own side of it. */
  let led: LineTour | null = null;
  let dara: GuideTour | null = null;
  /** Counts up with every call for him, so that one called off while he loads brings no one. */
  let calls = 0;
  /** True while the tours themselves emit, so their own events don't end Dara's. */
  let emitting = false;

  const wait = el('p', 'overlay overlay-loading view-wait');
  wait.setAttribute('role', 'status');
  wait.dataset.testid = 'guide-wait';
  const dot = el('span', 'loading-dot');
  dot.setAttribute('aria-hidden', 'true');
  wait.append(dot, tr('Dara is on his way…'));
  wait.hidden = true;
  view.append(wait);

  const emit = (event: ViewEvent): void => {
    emitting = true;
    bus.emit(event);
    emitting = false;
  };
  const endGuide = (goHome: boolean): void => {
    if (!led) return;
    setAttr(led.button, 'aria-pressed', 'false');
    led = null;
    calls += 1;
    wait.hidden = true;
    dara?.dispose();
    dara = null;
    emit({ type: 'tour', on: false });
    if (goHome) emit({ type: 'overview' });
  };
  const stopAll = (): void => {
    endGuide(false);
    for (const { captions } of tours) captions.stop();
  };
  /** With whom the tours go on from now on; the buttons say it. */
  const showTitles = (): void => {
    const by = guide && wantsGuide() ? 'guide' : 'captions';
    for (const { button, titles } of tours) setAttr(button, 'title', titles[by]);
  };
  const choose = (withGuide: boolean): void => {
    keepGuide(withGuide);
    showTitles();
  };
  const startCaptions = (tour: LineTour, stop: number): void => {
    stopAll();
    tour.captions.start(stop);
  };
  /** Calls Dara, to begin at a stop or to go on where he was; the press that did so lets his voice be heard. */
  const callDara = (link: GuideLink, tour: LineTour, begin: number | GuideAt): void => {
    stopAll();
    led = tour;
    const call = ++calls;
    setAttr(tour.button, 'aria-pressed', 'true');
    // The 3D view gets him ready meanwhile.
    emit({ type: 'tour', on: true, guide: true });
    const bring = ({ createGuideTour }: GuideModule): void => {
      wait.hidden = true;
      dara = createGuideTour({
        link,
        app,
        view,
        line: tour.line,
        stages: tour.stages,
        begin,
        onStage: (stage) => emit({ type: 'selectStage', stage }),
        onCaptionsOnly: (stop) => {
          choose(false);
          startCaptions(tour, stop);
        },
        onOver: endGuide,
      });
    };
    if (loaded) return bring(loaded);
    wait.hidden = false;
    import('./guide/guideTour').then(
      (module) => {
        loaded = module;
        if (call === calls && !signal.aborted) bring(module);
      },
      (error: unknown) => {
        console.error('The tour guide could not load:', error);
        if (call === calls && !signal.aborted) startCaptions(tour, typeof begin === 'number' ? begin : begin.stop);
      },
    );
  };

  /** Dara is asked for by name: from now on he leads the tours. */
  const askForDara = (link: GuideLink, tour: LineTour, stop: number): void => {
    choose(true);
    wakePlayer();
    callDara(link, tour, stop);
  };
  const addTour = (line: LineId, button: HTMLButtonElement, titles: LineTour['titles'], stopS: number, testIdSuffix: string, stepText: (stage: StageInfo, index: number, stops: number) => string): void => {
    const stages = stagesOf(line);
    const captions = createTour({
      bus,
      stages,
      view,
      signal,
      stopS,
      testIdSuffix,
      stepText,
      onChange: (running) => setAttr(button, 'aria-pressed', String(running)),
      onCallGuide: guide ? (stop) => askForDara(guide, tour, stop) : undefined,
    });
    const tour: LineTour = { line, stages, button, titles, captions };
    tours.push(tour);
    onPress(
      button,
      () => {
        if (led === tour || captions.running) return stopAll();
        if (!guide || !wantsGuide()) return startCaptions(tour, 0);
        wakePlayer();
        callDara(guide, tour, 0);
      },
      signal,
    );
  };
  const tourButton = (className: string, testId: string, label: string): HTMLButtonElement => {
    const button = el('button', className, label);
    button.type = 'button';
    button.dataset.testid = testId;
    button.setAttribute('aria-pressed', 'false');
    return button;
  };

  // The UHT line's starts from the rail head, before "Whole plant": it walks the rail's stages in order.
  const first = tourButton('link tour-open', 'tour', tr('Tour'));
  const firstTitles = {
    guide: tr('Dara shows you stages 1 to 10 and explains each, in English or Khmer, in 4 to 5 minutes'),
    captions: tr('Guided tour: stages 1 to 10 with a caption each, about 3 minutes'),
  };
  const overview = railRoot.querySelector('button[data-testid="overview"]');
  if (overview) overview.before(first);
  else railRoot.querySelector('.rail-head')?.append(first);
  addTour('uht', first, firstTitles, TOUR_STOP_S, '', (stage, _index, stops) => t`Stage ${stage.id} of ${stops} · ${tr(stage.name)}`);
  // Then one for each other line shown. Starting one tour stops the others.
  let after: HTMLElement = first;
  for (const { line, name: english, stopS } of LINE_TOURS) {
    const name = tr(english);
    const own = lines.includes(line) ? stagesOf(line) : [];
    if (own.length === 0) continue;
    // In the line's own group header (phase 21), so the rail head keeps one row; beside the first where the rail is ungrouped.
    const groupHead = rail.groupHead(line);
    const button = tourButton(
      groupHead ? 'link tour-open tour-group' : 'link tour-open',
      `tour-${line}`,
      groupHead ? tr('Tour') : t`${name} tour`,
    );
    const [firstId, lastId] = [own[0]?.id ?? '', own.at(-1)?.id ?? ''];
    const titles = {
      guide: t`${name} tour: Dara shows you stages ${firstId} to ${lastId} and explains each, about 3 minutes`,
      captions: t`${name} tour: stages ${firstId} to ${lastId} with a caption each, about 2 minutes`,
    };
    button.setAttribute('aria-label', t`${name} tour`);
    if (groupHead) groupHead.append(button);
    else after.after(button);
    after = button;
    addTour(line, button, titles, stopS, `-${line}`, (stage, index, stops) => t`${name} line · stage ${stage.id} (${index + 1} of ${stops}) · ${tr(stage.name)}`);
  }

  showTitles();

  // And the way to Dara from the 3D view itself. While he leads a tour his card has the buttons, and this one is away (guide.css).
  const callButton = guide ? el('button', 'btn view-tool guide-call', tr('Tour with Dara')) : null;
  if (guide && callButton) {
    callButton.type = 'button';
    callButton.dataset.testid = 'tour-dara';
    callButton.title = tr('Dara, your guide, shows you the plant and explains it by voice, in English or Khmer');
    tools.prepend(callButton);
    onPress(
      callButton,
      () => {
        const id = stage();
        const tour = (id !== null && tours.find(({ line }) => line === lineOfStage(id))) || tours[0];
        if (tour) askForDara(guide, tour, 0);
      },
      signal,
    );
  }

  // A stage of his tour, picked on the rail or in the plant, he goes to; anything else that moves the view ends it where it
  // is: another line's stage, Escape or "Whole plant", a batch picked in quarantine, the walk.
  const stopListening = bus.on((event) => {
    if (emitting || !led) return;
    if (event.type === 'selectStage' && dara?.pick(event.stage)) return;
    if (event.type === 'tour' ? !event.on : true) endGuide(false);
  });

  const kept = from && tours.find(({ line }) => line === from.line);
  if (guide && kept) callDara(guide, kept, from.at);

  return {
    state: () => (led && dara ? { line: led.line, at: dara.at } : undefined),
    update(nowMs) {
      for (const { captions } of tours) captions.update(nowMs);
    },
    frame: (nowMs) => dara?.frame(nowMs),
    dispose() {
      stopAll(); // so the 3D view hears that it is over
      stopListening();
      for (const { button, captions } of tours) {
        captions.dispose();
        button.remove();
      }
      callButton?.remove();
      wait.remove();
    },
  };
}

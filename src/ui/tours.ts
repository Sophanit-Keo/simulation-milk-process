// The "Tour" buttons (phases 5, 20 and 32): one tour for each line, from the rail. A guide leads it, Vina or Dara (phases 35
// and 36, D45 and D49): they come to each stage and explain it by voice; or, for a viewer who would rather read, it shows two
// lines of text at each stage (tour.ts), as it does when the guide's part cannot be loaded. The start screen asks who leads
// (start/), and begins a tour here too; "Guided tour", over the 3D view, opens it for the line on the panel. The guide's part
// of the program and the voice load when they are first asked for.
import { lineOfStage, type GuideId, type GuideLink, type LineId, type StageId, type StageInfo, type ViewBus, type ViewEvent } from '../contracts';
import { msg, t, tr } from '../i18n';
import { el, onPress, setAttr, setText } from './dom';
import type { GuideAt, GuideTour } from './guide/guideTour';
import { chosenGuide, GUIDE_NAMES, keepWantsGuide, wantsGuide } from './guideChoice';
import type { StageRail } from './stageRail';
import { createTour, SCM_TOUR_STOP_S, TOUR_STOP_S, YOGURT_TOUR_STOP_S, type Tour } from './tour';
import { wakePlayer } from './voicePlayer';

/** The tours after the first, each through its own line's stages: the yogurt's (phase 20), the condensed milk's (phase 32). */
const LINE_TOURS: readonly { line: LineId; name: string; stopS: number }[] = [
  { line: 'yogurt', name: msg('Yogurt'), stopS: YOGURT_TOUR_STOP_S },
  { line: 'scm', name: msg('Condensed milk'), stopS: SCM_TOUR_STOP_S },
];

/** The tour that a guide leads, for the HUD that is built in another language meanwhile: they go on in that one. */
export interface LedTour {
  line: LineId;
  guide: GuideId;
  at: GuideAt;
}

export interface ToursOptions {
  app: HTMLElement;
  /** The 3D view's box, where the captions and the guide's card go. */
  view: HTMLElement;
  /** The buttons over it (viewTools.ts): "Guided tour" stands first among them. */
  tools: HTMLElement;
  railRoot: HTMLElement;
  rail: StageRail;
  bus: ViewBus;
  /** What the guide shares with the 3D view; without it the tours show their captions. */
  guide: GuideLink | undefined;
  lines: readonly LineId[];
  stagesOf(line: LineId): readonly StageInfo[];
  /** The stage on the panel, whose line "Guided tour" is for. */
  stage(): StageId | null;
  /** The guide's tour in the HUD that this one takes over from. */
  from?: LedTour | undefined;
  /** Opens the start screen on its tours, this line's picked; without it there is no button for that. */
  onAskTour: ((line: LineId) => void) | undefined;
  /** A tour is over: at its end, or because the viewer stopped it. */
  onOver: ((line: LineId, atEnd: boolean) => void) | undefined;
  signal: AbortSignal;
}

export interface Tours {
  /** A guide leads a tour, or is on the way. */
  readonly guided: boolean;
  /** The guide's tour, once they lead one. */
  state(): LedTour | undefined;
  /** Has a guide lead a line's tour, from its beginning. */
  begin(line: LineId, guide: GuideId): void;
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
  /** What the button says that it starts: a tour with this guide, or the captions'. */
  titles: Readonly<{ guide(name: string): string; captions: string }>;
  captions: Tour;
}

type GuideModule = typeof import('./guide/guideTour');
/** The guide's part of the program, once it has loaded. */
let loaded: GuideModule | null = null;

export function createTours({ app, view, tools, railRoot, rail, bus, guide: link, lines, stagesOf, stage, from, onAskTour, onOver, signal }: ToursOptions): Tours {
  const tours: LineTour[] = [];
  /** The tour that a guide leads or, while their part still loads, will lead; and their own side of it. */
  let led: { tour: LineTour; guide: GuideId } | null = null;
  let leader: GuideTour | null = null;
  /** Counts up with every call for a guide, so that one called off while they load brings no one. */
  let calls = 0;
  /** True while the tours themselves emit, so their own events don't end the guide's. */
  let emitting = false;

  const wait = el('p', 'overlay overlay-loading view-wait');
  wait.setAttribute('role', 'status');
  wait.dataset.testid = 'guide-wait';
  const dot = el('span', 'loading-dot');
  dot.setAttribute('aria-hidden', 'true');
  const waitText = el('span');
  wait.append(dot, waitText);
  wait.hidden = true;
  view.append(wait);

  const emit = (event: ViewEvent): void => {
    emitting = true;
    bus.emit(event);
    emitting = false;
  };
  const endGuide = (goHome: boolean): void => {
    if (!led) return;
    setAttr(led.tour.button, 'aria-pressed', 'false');
    led = null;
    delete app.dataset.guided;
    calls += 1;
    wait.hidden = true;
    leader?.dispose();
    leader = null;
    emit({ type: 'tour', on: false });
    if (goHome) emit({ type: 'overview' });
  };
  const stopAll = (): void => {
    endGuide(false);
    for (const { captions } of tours) captions.stop();
  };
  /** With whom the tours go on from now on; the buttons say it. */
  const showTitles = (): void => {
    const name = link && wantsGuide() ? tr(GUIDE_NAMES[chosenGuide()]) : null;
    for (const { button, titles } of tours) setAttr(button, 'title', name === null ? titles.captions : titles.guide(name));
  };
  const choose = (withGuide: boolean): void => {
    keepWantsGuide(withGuide);
    showTitles();
  };
  const startCaptions = (tour: LineTour, stop: number): void => {
    stopAll();
    tour.captions.start(stop);
  };
  /** Calls a guide, to begin at a stop or to go on where they were; the press that did so lets the voice be heard. */
  const callGuide = (own: GuideLink, tour: LineTour, guide: GuideId, begin: number | GuideAt): void => {
    stopAll();
    led = { tour, guide };
    app.dataset.guided = guide; // in the full view the plant, the guide and the words have the screen (styles/guide.css)
    const call = ++calls;
    setAttr(tour.button, 'aria-pressed', 'true');
    // The 3D view gets them ready meanwhile.
    emit({ type: 'tour', on: true, guide });
    const bring = ({ createGuideTour }: GuideModule): void => {
      wait.hidden = true;
      leader = createGuideTour({
        link: own,
        app,
        view,
        guide,
        line: tour.line,
        stages: tour.stages,
        begin,
        onStage: (id) => emit({ type: 'selectStage', stage: id }),
        onCaptionsOnly: (stop) => {
          choose(false);
          startCaptions(tour, stop);
        },
        onOver: (atEnd) => {
          endGuide(atEnd);
          onOver?.(tour.line, atEnd);
        },
      });
    };
    if (loaded) return bring(loaded);
    setText(waitText, t`${tr(GUIDE_NAMES[guide])} is on the way…`);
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

  /** A guide is asked for: from now on one leads the tours. */
  const askForGuide = (own: GuideLink, tour: LineTour, stop: number, guide: GuideId = chosenGuide()): void => {
    choose(true);
    wakePlayer();
    callGuide(own, tour, guide, stop);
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
      onOver: (atEnd) => onOver?.(line, atEnd),
      guideName: () => tr(GUIDE_NAMES[chosenGuide()]),
      onCallGuide: link ? (stop) => askForGuide(link, tour, stop) : undefined,
    });
    const tour: LineTour = { line, stages, button, titles, captions };
    tours.push(tour);
    onPress(
      button,
      () => {
        if (led?.tour === tour || captions.running) return stopAll();
        if (!link || !wantsGuide()) return startCaptions(tour, 0);
        askForGuide(link, tour, 0);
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
    guide: (name: string) => t`${name} shows you stages 1 to 10 and explains each, in English or Khmer, in 4 to 5 minutes`,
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
      guide: (who: string) => t`${name} tour: ${who} shows you stages ${firstId} to ${lastId} and explains each, about 3 minutes`,
      captions: t`${name} tour: stages ${firstId} to ${lastId} with a caption each, about 2 minutes`,
    };
    button.setAttribute('aria-label', t`${name} tour`);
    if (groupHead) groupHead.append(button);
    else after.after(button);
    after = button;
    addTour(line, button, titles, stopS, `-${line}`, (stage, index, stops) => t`${name} line · stage ${stage.id} (${index + 1} of ${stops}) · ${tr(stage.name)}`);
  }

  showTitles();

  // And the way to a guided tour from the 3D view itself. While a guide leads one their card has the buttons, and this one is away (guide.css).
  const askButton = link && onAskTour ? el('button', 'btn view-tool guide-call', tr('Guided tour')) : null;
  if (askButton && onAskTour) {
    askButton.type = 'button';
    askButton.dataset.testid = 'guided-tour';
    askButton.title = tr('Vina or Dara shows you the plant and explains it by voice, in English or Khmer');
    tools.prepend(askButton);
    onPress(
      askButton,
      () => {
        const id = stage();
        onAskTour(id === null ? 'uht' : lineOfStage(id));
      },
      signal,
    );
  }

  // A stage of their tour, picked on the rail or in the plant, the guide goes to; anything else that moves the view ends it
  // where it is: another line's stage, Escape or "Whole plant", a batch picked in quarantine, the walk.
  const stopListening = bus.on((event) => {
    if (emitting || !led) return;
    if (event.type === 'selectStage' && leader?.pick(event.stage)) return;
    if (event.type === 'tour' ? !event.on : true) endGuide(false);
  });

  const kept = from && tours.find(({ line }) => line === from.line);
  if (link && kept) callGuide(link, kept, from.guide, from.at);

  return {
    get guided() {
      return led !== null;
    },
    state: () => (led && leader ? { line: led.tour.line, guide: led.guide, at: leader.at } : undefined),
    begin(line, guide) {
      const tour = tours.find((each) => each.line === line);
      if (!tour) return;
      if (link) askForGuide(link, tour, 0, guide);
      else startCaptions(tour, 0);
    },
    update(nowMs) {
      for (const { captions } of tours) captions.update(nowMs);
    },
    frame: (nowMs) => leader?.frame(nowMs),
    dispose() {
      stopAll(); // so the 3D view hears that it is over
      stopListening();
      for (const { button, captions } of tours) {
        captions.dispose();
        button.remove();
      }
      askButton?.remove();
      wait.remove();
    },
  };
}

// A tour with a guide, Vina or Dara (phases 35 and 36, D45 to D51). At each stop the camera flies to the stage, the guide
// comes, and then explains it sentence by sentence: the recorded voice, the words on the card, the mouth and hands and the
// machine that is shown all follow the recording. The tours (tours.ts) load this when one is first asked for; it knows
// nothing of the view bus, and tells them where it goes.
import styles from '../../styles/guide.css?inline';
import type { GuideId, GuideLink, LineId, StageId, StageInfo } from '../../contracts';
import { currentLang, tr } from '../../i18n';
import { fill, parsePieces } from '../../i18n/template';
import { dialogOpen, el, SPACE_TAKERS } from '../dom';
import { GUIDE_NAMES } from '../guideChoice';
import { voicePlayer, wakePlayer } from '../voicePlayer';
import { createGuideCard, type GuideWish } from './guideCard';
import { mouthAt, recordingOf, saidAt, stopsOf, type Recording, type Talk } from './talks';
import { createVoice, fetchRecording } from './voice';

/** The guide speaks once they stand there. If the 3D view cannot bring them, they speak after this long all the same. */
const NO_SHOW_S = 8;
/** A breath between the hello and the first stage, and before they go on to the next. */
const BREATH_S = 0.5;
const PARTING_S = 1.1;
/** "Back" so soon after a stage's first word goes to the stage before; later it has this one said again. */
const AGAIN_AFTER_S = 3;
/** A frame counts for no more than this: a page that was hidden has not used its time up. */
const MAX_FRAME_S = 0.5;
/** The bar of the present stop moves four times a second, as the HUD does, and glides in between. */
const PROGRESS_EVERY_S = 0.25;
/** Where the choice is kept to have the guide without the voice. */
const SOUND_KEY = 'simulation-milk-process:guide-sound';
/** With the focus in one of these the arrows and letters are not the guide's. */
const KEY_TAKERS = 'input, select, textarea, [contenteditable]:not([contenteditable="false"]), [role="menu"], .stages, .log';

/** How far a tour is. */
export interface GuideAt {
  stop: number;
  /** Which of the stop's talks, and which of its sentences. */
  talk: number;
  said: number;
  /** The guide has come, and speaks. */
  there: boolean;
  paused: boolean;
  sound: boolean;
}

export interface GuideTourOptions {
  link: GuideLink;
  app: HTMLElement;
  /** The 3D view's box, over which the guide's card lies. */
  view: HTMLElement;
  /** Who leads it. */
  guide: GuideId;
  line: LineId;
  stages: readonly StageInfo[];
  /** The stop to begin at, or how far the tour was in the HUD that this one takes over from. */
  begin: number | GuideAt;
  /** They are on the way to a stage: the camera flies there first. */
  onStage(stage: StageId): void;
  /** The viewer goes on without the guide, from this stop. */
  onCaptionsOnly(stop: number): void;
  /** The tour is over: at its end, or because the viewer stopped it. */
  onOver(atEnd: boolean): void;
}

export interface GuideTour {
  readonly at: GuideAt;
  /** The viewer has picked a stage: the tour goes on from there. False if it is none of this tour's. */
  pick(stage: StageId): boolean;
  /** Every frame, before the 3D view's. */
  frame(nowMs: number): void;
  /** The card goes and the voice stops. */
  dispose(): void;
}

function readSound(): boolean {
  try {
    return localStorage.getItem(SOUND_KEY) !== 'off';
  } catch {
    return true;
  }
}
function keepSound(on: boolean): void {
  try {
    localStorage.setItem(SOUND_KEY, on ? 'on' : 'off');
  } catch {
    // Storage blocked: the choice lasts for this tour.
  }
}

export function createGuideTour({ link, app, view, guide, line, stages, begin, onStage, onCaptionsOnly, onOver }: GuideTourOptions): GuideTour {
  const { cue, state } = link;
  const lang = currentLang();
  const name = tr(GUIDE_NAMES[guide]);
  const stops = stopsOf(line, stages.map(({ id }) => id));
  const at: GuideAt = typeof begin === 'number' ? { stop: begin, talk: 0, said: 0, there: false, paused: false, sound: readSound() } : { ...begin };
  let recording: Recording | null = null;
  /** How long the guide has been on the way, and how long they have been still since a talk ended (null while they speak). */
  let waitedS = 0;
  let restedS: number | null = null;
  let sinceProgressS = 0;
  let lastMs = performance.now();

  const listeners = new AbortController();
  const { signal } = listeners;
  const sheet = el('style', '', styles);
  view.append(sheet);
  const card = createGuideCard(view, name, stops.length, (wish) => obey(wish), signal);
  const voice = createVoice({
    player: voicePlayer(),
    sound: at.sound,
    fetchFile: fetchRecording,
    onBlocked: () => showSound(false),
    onHeld: (held) => setPaused(held),
  });

  const talksHere = (): readonly Talk[] => stops[at.stop].talks;
  const talk = (): Talk => talksHere()[at.talk];
  /** Which of a stop's talks is about its stage: the first one follows the hello, the last one leads to the goodbye. */
  const stageTalk = (stop: number): number => Math.max(0, stops[stop].talks.findIndex(({ id }) => id.startsWith('stage-')));
  const recorded = (each: Talk): Recording => recordingOf(each, guide, lang);
  const lengthsS = (talks: readonly Talk[]): number => talks.reduce((sumS, each) => sumS + recorded(each).lengthS, 0);

  const showSound = (on: boolean): void => {
    at.sound = on;
    card.setSound(on);
  };
  const setPaused = (paused: boolean): void => {
    at.paused = paused;
    card.setPaused(paused);
    if (paused) voice.pause();
    else if (at.there && restedS === null) voice.go();
  };
  const showProgress = (): void => {
    const saidS = lengthsS(talksHere().slice(0, at.talk)) + (at.there ? voice.positionS : 0);
    card.progress(at.stop, saidS / lengthsS(talksHere()));
  };
  /** The sentence that comes next: its words, its machine if it names one, and the one shown near to meanwhile. */
  const comeTo = (said: number): void => {
    at.said = said;
    const { point, close, text } = talk().said[said];
    if (point !== null) cue.machineId = point;
    cue.closeUp = close;
    const stage = stages[at.stop];
    card.say(stage.id, tr(stage.name), fill(parsePieces(tr(text)), [name]));
  };
  const speak = (index: number, said = 0): void => {
    at.talk = index;
    at.there = true;
    restedS = null;
    recording = recorded(talk());
    voice.load(recording, said);
    comeTo(said);
    if (!at.paused && !document.hidden) voice.go();
    const next = talksHere()[index + 1] ?? stops[at.stop + 1]?.talks[0];
    if (next) voice.expect(recorded(next));
  };
  /** Off to a stop: the camera flies there, and the guide comes. */
  const goTo = (stop: number, index: number): void => {
    Object.assign(at, { stop, talk: index, said: 0, there: false });
    waitedS = 0;
    restedS = null;
    recording = recorded(talk());
    voice.load(recording); // so that it is there when they are
    const [first] = talk().said;
    cue.stop += 1;
    cue.stage = stops[stop].stage;
    cue.machineId = first.point;
    cue.closeUp = null;
    cue.doing = first.greets ? 'greet' : 'rest';
    cue.mouth = 0;
    setPaused(false);
    announce();
    onStage(stops[stop].stage);
  };
  const announce = (): void => {
    const stage = stages[at.stop];
    card.announce(stage.id, tr(stage.name));
    showProgress();
  };
  /** Has a talk of this stop said again, from the stage's first machine on. */
  const again = (index: number): void => {
    cue.machineId = talksHere()[index].said.find(({ point }) => point !== null)?.point ?? null;
    speak(index);
    setPaused(false);
  };
  const goOn = (): void => {
    if (at.talk + 1 < talksHere().length) speak(at.talk + 1);
    else if (at.stop + 1 < stops.length) goTo(at.stop + 1, 0);
    else onOver(true);
  };

  const obey = (wish: GuideWish): void => {
    const own = stageTalk(at.stop);
    if (wish === 'pause') setPaused(!at.paused);
    else if (wish === 'back') {
      const spokenS = lengthsS(talksHere().slice(own, at.talk)) + voice.positionS;
      if (at.stop > 0 && (!at.there || (at.talk <= own && spokenS < AGAIN_AFTER_S))) goTo(at.stop - 1, stageTalk(at.stop - 1));
      else if (at.there) again(Math.min(own, at.talk));
    } else if (wish === 'next') {
      if (at.there && at.talk < own) again(own);
      else if (at.stop + 1 < stops.length) goTo(at.stop + 1, 0);
      else if (at.there) {
        setPaused(false);
        goOn();
      }
    } else if (wish === 'sound') {
      showSound(!at.sound);
      keepSound(at.sound);
      if (at.sound) wakePlayer();
      voice.setSound(at.sound);
    } else if (wish === 'follow') cue.follow += 1;
    else if (wish === 'captions') onCaptionsOnly(at.stop);
    else onOver(false);
  };

  // What the card, and in the full view the clock's bar and the stage's panel, leave free of the 3D view.
  const bar = app.querySelector<HTMLElement>('.bar');
  const panel = app.querySelector<HTMLElement>('.panel');
  const note = view.querySelector<HTMLElement>('.overlay-scenario');
  const buttons = view.querySelector<HTMLElement>('.view-tools');
  const measure = (): void => {
    const box = view.getBoundingClientRect();
    const corner = (out: { width: number; height: number }, node: HTMLElement | null, widthOf: (at: DOMRect) => number): void => {
      const at = node?.getBoundingClientRect();
      const taken = at !== undefined && at.width > 0;
      out.width = taken ? widthOf(at) : 0;
      out.height = taken ? at.bottom - box.top : 0;
    };
    corner(cue.cornersPx.left, note, (at) => at.right - box.left);
    corner(cue.cornersPx.right, buttons, (at) => box.right - at.left);
    const covered = cue.coveredPx;
    covered.bottom = Math.max(0, box.bottom - card.root.getBoundingClientRect().top);
    covered.top = 0;
    covered.right = 0;
    if (app.dataset.full === undefined) return;
    if (bar) covered.top = Math.max(0, bar.getBoundingClientRect().bottom - box.top);
    const side = panel?.getBoundingClientRect();
    if (side && side.width > 0 && side.left > box.left + box.width / 2) covered.right = box.right - side.left;
  };
  const sizes = new ResizeObserver(measure);
  for (const node of [view, card.root, bar, panel, note, buttons]) if (node) sizes.observe(node);

  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) voice.pause(); // nobody is to speak where nobody looks
      else if (at.there && !at.paused && restedS === null) voice.go();
    },
    { signal },
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || dialogOpen(document)) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(KEY_TAKERS)) return;
      // In the full view the tour is like a film, and Space pauses it (hud.ts leaves it to the guide there).
      const space = event.key === ' ' && app.dataset.full !== undefined && !target?.closest(SPACE_TAKERS);
      // The key by its place, too: on a Khmer keyboard it writes another letter.
      const wish: GuideWish | null = event.key === 'ArrowLeft' ? 'back' : event.key === 'ArrowRight' ? 'next' : space || event.key.toLowerCase() === 'p' || event.code === 'KeyP' ? 'pause' : null;
      if (wish === null) return;
      event.preventDefault();
      if (!event.repeat) obey(wish);
    },
    { signal },
  );

  card.setPaused(at.paused);
  card.setSound(at.sound);
  if (typeof begin === 'number') goTo(begin, begin === 0 ? 0 : stageTalk(begin));
  else if (at.there) speak(at.talk, at.said);
  else {
    recording = recorded(talk());
    voice.load(recording);
    announce();
  }
  measure();

  return {
    get at() {
      return { ...at };
    },
    pick(stage) {
      const stop = stops.findIndex((each) => each.stage === stage);
      if (stop < 0) return false;
      if (stop !== at.stop) goTo(stop, stageTalk(stop));
      return true;
    },
    frame(nowMs) {
      const dtS = Math.min(MAX_FRAME_S, Math.max(0, (nowMs - lastMs) / 1000));
      lastMs = nowMs;
      card.offerFollow(state.viewerHas);
      if (!at.paused) {
        if (!at.there) {
          waitedS += dtS;
          if (state.thereAt === cue.stop || waitedS >= NO_SHOW_S) speak(at.talk, at.said);
        } else if (restedS !== null) {
          restedS += dtS;
          if (restedS >= (at.talk + 1 < talksHere().length ? BREATH_S : PARTING_S)) return goOn(); // the tour may be over with it
        } else if (voice.done) restedS = 0;
      }
      const speaking = at.there && restedS === null && voice.speaking;
      if (speaking && recording) {
        const said = saidAt(recording, voice.positionS);
        if (said !== at.said) comeTo(said);
      }
      const greets = !at.paused && restedS === null && talk().said[at.said].greets;
      cue.doing = greets ? 'greet' : speaking ? 'talk' : 'rest';
      cue.mouth = speaking && recording ? mouthAt(recording, voice.positionS) : 0;
      sinceProgressS += dtS;
      if (sinceProgressS >= PROGRESS_EVERY_S) {
        sinceProgressS = 0;
        showProgress();
      }
    },
    dispose() {
      listeners.abort();
      sizes.disconnect();
      voice.dispose();
      card.root.remove();
      sheet.remove();
      cue.closeUp = null;
      cue.doing = 'rest';
      cue.mouth = 0;
    },
  };
}

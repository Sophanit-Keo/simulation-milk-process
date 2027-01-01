// The guide's voice (phase 35, D47): it plays a talk's recording and says how far in it is, which moves the mouth and the
// subtitles. Where it cannot be heard, a clock counts on in its place, so that the guide goes on all the same: with the sound
// off, in a browser that lets none through, or when a recording does not come.
import { saidAt, type Recording } from './talks';

/** The guide waits so long for a recording; then they go on without it, and it joins in when it comes. */
const WAIT_S = 6;

export interface Voice {
  /** How far in the recording it is, in seconds. */
  readonly positionS: number;
  /** It speaks: neither paused, nor waiting for its recording, nor through with it. */
  readonly speaking: boolean;
  readonly done: boolean;
  /** What is said next, from one of its sentences on; go() begins it. */
  load(recording: Recording, said?: number): void;
  go(): void;
  pause(): void;
  setSound(on: boolean): void;
  /** Has a recording fetched that will be needed soon. */
  expect(recording: Recording): void;
  dispose(): void;
}

export interface VoiceOptions {
  player: HTMLAudioElement;
  sound: boolean;
  /** Gets a sound file as an address that the player can take; rejects if it cannot be had. */
  fetchFile(url: string): Promise<string>;
  /** The browser lets no sound through until the viewer presses something. */
  onBlocked(): void;
  /** Something other than this page has paused the sound, or lets it go on: a key of the keyboard, a call on the phone. */
  onHeld(held: boolean): void;
  /** Milliseconds, as performance.now(). */
  now?: () => number;
}

export function createVoice({ player, sound, fetchFile, onBlocked, onHeld, now = () => performance.now() }: VoiceOptions): Voice {
  let recording: Recording | null = null;
  let running = false;
  /** The player speaks, and its own time counts; otherwise the clock does, from `clockS` at `sinceMs` on. */
  let heard = false;
  let clockS = 0;
  let sinceMs = 0;
  /** The recording that the player holds. */
  let held: Recording | null = null;
  /** Counts up with every try to be heard, so that an older one, whose file comes late, gives up. */
  let tries = 0;
  const files = new Map<string, Promise<string>>();
  const listeners = new AbortController();
  const { signal } = listeners;

  const fileOf = (url: string): Promise<string> => {
    const known = files.get(url);
    if (known) return known;
    const file = fetchFile(url);
    files.set(url, file);
    file.catch(() => files.delete(url)); // asked for again, it may come
    return file;
  };
  /** Where a sentence begins; the first with the recording itself. */
  const startS = ({ startsS }: Recording, said: number): number => (said === 0 ? 0 : startsS[said]);
  const lengthS = (): number => recording?.lengthS ?? 0;
  const positionS = (): number => Math.min(lengthS(), heard ? player.currentTime : clockS + (running ? Math.max(0, now() - sinceMs) / 1000 : 0));
  const isDone = (): boolean => recording !== null && (positionS() >= lengthS() || (heard && player.ended));
  /** The clock counts on from here, after `inS` seconds. */
  const byClock = (inS = 0): void => {
    clockS = positionS();
    heard = false;
    sinceMs = now() + inS * 1000;
  };

  const beHeard = async (): Promise<void> => {
    const wanted = recording;
    if (!wanted?.url || !sound || !running || heard) return;
    const own = ++tries;
    const given = (): boolean => own !== tries || !running || !sound || recording !== wanted;
    byClock(WAIT_S);
    try {
      if (held !== wanted) {
        const file = await fileOf(wanted.url);
        if (given()) return;
        held = wanted;
        player.src = file;
        // A sentence is heard whole: from its start, though the clock may have gone on into it.
        const fromS = startS(wanted, saidAt(wanted, positionS()));
        if (fromS > 0) {
          await new Promise((resolve) => player.addEventListener('loadedmetadata', resolve, { once: true, signal }));
          if (given()) return;
          player.currentTime = fromS;
        }
      }
      await player.play();
      if (!given()) heard = true;
    } catch (error) {
      if (given()) return;
      held = null;
      byClock();
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        sound = false;
        onBlocked();
      } else console.error('The guide goes on without a voice for a moment:', error);
    }
  };
  /** Silences the player, and counts on by the clock. */
  const hush = (): void => {
    tries += 1;
    byClock();
    player.pause();
  };

  player.addEventListener(
    'pause',
    () => {
      if (!heard || !running || player.ended) return;
      byClock();
      running = false;
      onHeld(true);
    },
    { signal },
  );
  player.addEventListener(
    'play',
    () => {
      if (running || held !== recording || recording === null) return;
      running = true;
      heard = true;
      onHeld(false);
    },
    { signal },
  );

  return {
    get positionS() {
      return positionS();
    },
    get speaking() {
      return running && (heard || now() >= sinceMs) && !isDone();
    },
    get done() {
      return isDone();
    },
    load(next, said = 0) {
      hush();
      running = false;
      held = null;
      recording = next;
      clockS = startS(next, said);
      if (sound && next.url) fileOf(next.url).catch(() => {});
    },
    go() {
      if (running || recording === null) return;
      sinceMs = now();
      running = true;
      void beHeard();
    },
    pause() {
      if (!running) return;
      hush();
      running = false;
    },
    setSound(on) {
      if (sound === on) return;
      sound = on;
      if (!on) {
        held = null;
        hush();
      } else if (running) void beHeard();
    },
    expect({ url }) {
      if (sound && url) fileOf(url).catch(() => {});
    },
    dispose() {
      listeners.abort();
      hush();
      running = false;
      // The player lets go of its file before the file's address is taken back: it may have only just begun to load it.
      player.removeAttribute('src');
      player.load();
      for (const file of files.values()) file.then((address) => URL.revokeObjectURL(address)).catch(() => {});
    },
  };
}

/** A recording as a file in the page's memory: it plays from any second on, whatever the server can do. */
export async function fetchRecording(url: string): Promise<string> {
  const answer = await fetch(`${import.meta.env.BASE_URL}${url}`);
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`);
  return URL.createObjectURL(await answer.blob());
}

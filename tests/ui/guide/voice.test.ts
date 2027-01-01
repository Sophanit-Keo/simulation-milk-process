// The guide's voice (phase 35, D47): where they are in a recording, by the sound where it can be heard and by a clock where it
// cannot. A stand-in plays the part of the browser's sound element.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Recording } from '../../../src/ui/guide/talks';
import { createVoice, type Voice, type VoiceOptions } from '../../../src/ui/guide/voice';

class FakePlayer extends EventTarget {
  src = '';
  currentTime = 0;
  paused = true;
  ended = false;
  /** What play() does: null lets the sound through. */
  refuses: string | null = null;
  play(): Promise<void> {
    if (this.refuses) return Promise.reject(new DOMException('no', this.refuses));
    this.paused = false;
    this.dispatchEvent(new Event('play'));
    return Promise.resolve();
  }
  pause(): void {
    if (this.paused) return;
    this.paused = true;
    this.dispatchEvent(new Event('pause'));
  }
  /** Lets it play on. */
  run(seconds: number): void {
    if (!this.paused) this.currentTime += seconds;
  }
  end(): void {
    this.ended = true;
    this.paused = true;
    this.dispatchEvent(new Event('pause'));
  }
  removeAttribute(name: 'src'): void {
    this[name] = '';
  }
  /** What it holds once it has begun to load. */
  loads = '';
  load(): void {
    this.loads = this.src;
  }
}

const talk: Recording = { url: 'audio/guide/en/stage-1.mp3?v=1', lengthS: 10, startsS: [0.1, 3, 7], mouth: '' };
const other: Recording = { url: 'audio/guide/en/stage-2.mp3?v=1', lengthS: 5, startsS: [0.1], mouth: '' };
const unrecorded: Recording = { url: '', lengthS: 4, startsS: [0, 2], mouth: '' };

let nowMs = 0;
let player: FakePlayer;
/** The files on their way: each comes, or fails, when a test says so. */
let files: { url: string; come(): void; fail(): void }[];
const heldTo = vi.fn();
const blocked = vi.fn();

const later = (seconds: number): void => {
  nowMs += seconds * 1000;
  player.run(seconds);
};
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const make = (options: Partial<VoiceOptions> = {}): Voice =>
  createVoice({
    player: player as unknown as HTMLAudioElement,
    sound: true,
    fetchFile: (url) => new Promise((resolve, reject) => files.push({ url, come: () => resolve(`blob:${url}`), fail: () => reject(new Error('404')) })),
    onBlocked: blocked,
    onHeld: heldTo,
    now: () => nowMs,
    ...options,
  });

beforeEach(() => {
  nowMs = 1_000;
  player = new FakePlayer();
  files = [];
  heldTo.mockClear();
  blocked.mockClear();
});

describe('the guide’s voice', () => {
  it('waits for the recording, then goes by the sound', async () => {
    const voice = make();
    voice.load(talk);
    expect(files.map(({ url }) => url)).toEqual([talk.url]);
    voice.go();
    later(2);
    expect(voice.positionS).toBe(0);
    expect(voice.speaking).toBe(false);
    files[0].come();
    await settle();
    expect(player.src).toBe(`blob:${talk.url}`);
    later(1.5);
    expect(voice.positionS).toBeCloseTo(1.5);
    expect(voice.speaking).toBe(true);
    player.end();
    expect(voice.done).toBe(true);
    expect(heldTo).not.toHaveBeenCalled();
  });

  it('goes on without a sound that does not come, and speaks the sentence whole when it comes late', async () => {
    const voice = make();
    voice.load(talk);
    voice.go();
    later(6);
    expect(voice.speaking).toBe(true);
    later(4);
    expect(voice.positionS).toBeCloseTo(4);
    files[0].come();
    await settle();
    player.dispatchEvent(new Event('loadedmetadata'));
    await settle();
    expect(voice.positionS).toBe(3); // the second sentence, from its start
    expect(voice.speaking).toBe(true);
  });

  it('goes by the clock when the file is missing, and asks for it again the next time', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const voice = make();
    voice.load(talk);
    voice.go();
    files[0].fail();
    await settle();
    later(2);
    expect(voice.positionS).toBeCloseTo(2);
    later(9);
    expect(voice.done).toBe(true);
    expect(voice.speaking).toBe(false);
    voice.load(talk);
    expect(files).toHaveLength(2);
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });

  it('says that the browser lets no sound through, and goes on by the clock', async () => {
    player.refuses = 'NotAllowedError';
    const voice = make();
    voice.load(talk);
    voice.go();
    files[0].come();
    await settle();
    expect(blocked).toHaveBeenCalledOnce();
    later(1);
    expect(voice.positionS).toBeCloseTo(1);
    // The viewer presses the sound button: now it may.
    player.refuses = null;
    voice.setSound(true);
    await settle();
    expect(player.paused).toBe(false);
  });

  it('stands still while it is paused, by the sound and by the clock', async () => {
    const voice = make();
    voice.load(talk);
    voice.go();
    files[0].come();
    await settle();
    player.currentTime = 2;
    voice.pause();
    expect(player.paused).toBe(true);
    later(20);
    expect(voice.positionS).toBe(2);
    expect(voice.speaking).toBe(false);
    voice.go();
    await settle();
    expect(player.src).toBe(`blob:${talk.url}`);
    later(1);
    expect(voice.positionS).toBeCloseTo(3);

    voice.setSound(false);
    expect(player.paused).toBe(true);
    later(1);
    expect(voice.positionS).toBeCloseTo(4);
    voice.pause();
    later(5);
    expect(voice.positionS).toBeCloseTo(4);
    expect(heldTo).not.toHaveBeenCalled();
  });

  it('follows what else pauses the sound: a key of the keyboard, a call', async () => {
    const voice = make();
    voice.load(talk);
    voice.go();
    files[0].come();
    await settle();
    player.currentTime = 2;
    player.pause();
    expect(heldTo).toHaveBeenLastCalledWith(true);
    later(5);
    expect(voice.positionS).toBe(2);
    void player.play();
    expect(heldTo).toHaveBeenLastCalledWith(false);
    later(1);
    expect(voice.positionS).toBeCloseTo(3);
  });

  it('leaves the file of a talk that is over with alone, however late it comes', async () => {
    const voice = make();
    voice.load(talk);
    voice.go();
    voice.load(other);
    voice.go();
    files[1].come();
    await settle();
    files[0].come();
    await settle();
    expect(player.src).toBe(`blob:${other.url}`);
    expect(voice.positionS).toBe(0);
  });

  it('fetches ahead once, and nothing at all with the sound off', () => {
    const voice = make();
    voice.expect(talk);
    voice.load(talk);
    voice.expect(talk);
    expect(files).toHaveLength(1);
    const silent = make({ sound: false });
    silent.load(other);
    silent.expect(talk);
    silent.go();
    later(3);
    expect(silent.positionS).toBeCloseTo(3);
    expect(files).toHaveLength(1);
  });

  it('has the player let go of its file before it takes the file’s address back, when the tour is over', async () => {
    const heldThen: string[] = [];
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => void heldThen.push(player.loads));
    const voice = make();
    voice.load(talk);
    voice.go();
    voice.expect(other);
    files[0].come();
    await settle();
    player.loads = player.src;
    voice.dispose();
    files[1].come(); // too late for the guide, and taken back all the same
    await settle();
    expect(player.paused).toBe(true);
    expect(revoke.mock.calls).toEqual([[`blob:${talk.url}`], [`blob:${other.url}`]]);
    expect(heldThen).toEqual(['', '']);
    revoke.mockRestore();
  });

  it('takes a talk without a recording by its length', () => {
    const voice = make();
    voice.load(unrecorded, 1);
    voice.go();
    expect(voice.positionS).toBe(2);
    later(1.9);
    expect(voice.done).toBe(false);
    later(0.2);
    expect(voice.done).toBe(true);
    expect(files).toHaveLength(0);
  });
});

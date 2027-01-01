// What the guides say at each stop, and when (phases 35 and 36, D47 and D49): their words, the same for Vina and Dara, from
// src/data/guide.json; and from src/data/guideVoice.json, which assets/guide/join.py writes, how long each guide's
// recording is, where its sentences begin and how far the mouth is open meanwhile. No DOM here.
import type { GuideId, LineId, StageId } from '../../contracts';
import guideJson from '../../data/guide.json';
import voiceJson from '../../data/guideVoice.json';
import type { Lang } from '../../i18n';

/** One sentence or two: a subtitle. */
export interface Said {
  /** In English; its Khmer is src/i18n/km/guide.json's. {0} stands for the guide's name. */
  text: string;
  /** The machine they go to and show as they say it. */
  point: string | null;
  /** The machine that is shown near to meanwhile, without them: after they have shown it, if they do. */
  close: string | null;
  /** They say it with a sampeah. */
  greets: boolean;
}

/** What a guide says in one go: a hello, a stage, a goodbye. One recording of each guide in each language. */
export interface Talk {
  id: string;
  said: readonly Said[];
}

export interface Recording {
  /** The sound file, from the app's root. */
  url: string;
  lengthS: number;
  /** Where each sentence begins. */
  startsS: readonly number[];
  /** How far the mouth is open, MOUTH_HZ times a second: a digit from 0, shut, to 9, wide open. */
  mouth: string;
}

export interface GuideStop {
  stage: StageId;
  talks: readonly Talk[];
}

export const MOUTH_HZ = 12;

interface LineJson {
  text: string;
  point?: string;
  close?: string;
  do?: string;
}
interface RecordingJson {
  hash: string;
  /** The words that were said, as a hash: the tests compare it with the script of today. */
  words: string;
  lengthS: number;
  startsS: number[];
  mouth: string;
}
const TALKS = guideJson.talks as Readonly<Record<string, readonly LineJson[]>>;
const RECORDINGS = voiceJson as Readonly<Record<GuideId, Readonly<Record<Lang, Readonly<Record<string, RecordingJson>>>>>>;

function talk(id: string): Talk | null {
  const lines = TALKS[id];
  return lines ? { id, said: lines.map(({ text, point, close, do: does }) => ({ text, point: point ?? null, close: close ?? null, greets: does === 'greet' })) } : null;
}

/** A line's stops: the guide says hello before the first stage and goodbye after the last. */
export function stopsOf(line: LineId, stages: readonly StageId[]): GuideStop[] {
  return stages.map((stage, index) => {
    const ids = [index === 0 && `hello-${line}`, `stage-${stage}`, index === stages.length - 1 && `bye-${line}`];
    return { stage, talks: ids.flatMap((id) => (id === false ? [] : (talk(id) ?? []))) };
  });
}

/** A guide's recording of a talk in a language; without one, as long as its words take to read. */
export function recordingOf({ id, said }: Talk, guide: GuideId, lang: Lang): Recording {
  const made = RECORDINGS[guide][lang][id];
  if (made && made.startsS.length === said.length) return { ...made, url: `audio/guide/${guide}/${lang}/${id}.mp3?v=${made.hash}` };
  const startsS: number[] = [];
  let lengthS = 0;
  for (const { text } of said) {
    startsS.push(lengthS);
    lengthS += 1.2 + text.length / 14;
  }
  return { url: '', lengthS, startsS, mouth: '' };
}

/** The sentence said `positionS` into a recording. */
export function saidAt({ startsS }: Recording, positionS: number): number {
  let at = 0;
  while (at + 1 < startsS.length && (startsS[at + 1] ?? Infinity) <= positionS) at += 1;
  return at;
}

/** How far the mouth is open then: 0 shut, 1 wide open. */
export function mouthAt({ mouth }: Recording, positionS: number): number {
  const at = Math.max(0, positionS * MOUTH_HZ);
  const index = Math.floor(at);
  const here = Number(mouth[index] ?? 0);
  const next = Number(mouth[index + 1] ?? 0);
  return (here + (next - here) * (at - index)) / 9;
}

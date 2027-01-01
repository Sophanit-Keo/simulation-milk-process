// What the guides say (phases 35 and 36, D47 and D49): their script, each guide's recordings of it in both languages, and
// how the screen finds its way in them.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GUIDE_IDS, LINE_IDS, lineOfStage, STAGE_IDS, type GuideId, type LineId } from '../../../src/contracts';
import guideJson from '../../../src/data/guide.json';
import voiceJson from '../../../src/data/guideVoice.json';
import { LANGS, type Lang } from '../../../src/i18n';
import khmerJson from '../../../src/i18n/km/guide.json';
import screenJson from '../../../src/i18n/km/screen.json';
import { fill, parsePieces, placesOf } from '../../../src/i18n/template';
import { SHOTS } from '../../../src/scene/guide/shots';
import { MOUTH_HZ, mouthAt, recordingOf, saidAt, stopsOf, type Recording } from '../../../src/ui/guide/talks';
import { GUIDE_NAMES } from '../../../src/ui/guideChoice';
import { TOUR_MINUTES } from '../../../src/ui/start/startScreen';

const PUBLIC = new URL('../../../public/', import.meta.url);
const stagesOf = (line: LineId) => STAGE_IDS.filter((id) => lineOfStage(id) === line);
const shortHash = (what: string | Buffer): string => createHash('sha256').update(what).digest('hex').slice(0, 8);
const talks = LINE_IDS.flatMap((line) => stopsOf(line, stagesOf(line)).flatMap((stop) => stop.talks));
/** What is known of the recordings: a guide's, in a language, by the talk. */
type Made = Readonly<Record<string, { hash: string; words: string }>>;
const madeBy = (guide: GuideId, lang: Lang): Made => (voiceJson as Readonly<Record<GuideId, Readonly<Record<Lang, Made>>>>)[guide][lang];
const EACH = GUIDE_IDS.flatMap((guide) => LANGS.map((lang) => [guide, lang] as const));

describe('the guide’s script (src/data/guide.json)', () => {
  it('has a talk for every stage, a hello before each line and a goodbye after it, and no other', () => {
    for (const line of LINE_IDS) {
      const stops = stopsOf(line, stagesOf(line));
      expect(stops.map(({ stage }) => stage)).toEqual(stagesOf(line));
      expect(stops[0].talks.map(({ id }) => id)).toEqual([`hello-${line}`, `stage-${stops[0].stage}`]);
      expect(stops.at(-1)?.talks.map(({ id }) => id)).toEqual([`stage-${stops.at(-1)?.stage}`, `bye-${line}`]);
      for (const { stage, talks: own } of stops.slice(1, -1)) expect(own.map(({ id }) => id)).toEqual([`stage-${stage}`]);
    }
    expect(talks.map(({ id }) => id).sort()).toEqual(Object.keys(guideJson.talks).sort());
  });

  it('greets in each hello and goodbye, and nowhere else', () => {
    for (const { id, said } of talks) expect(said.some(({ greets }) => greets), id).toBe(/^(hello|bye)-/.test(id));
  });

  it('has the guide say their own name in every hello, and nowhere else', () => {
    for (const { id, said } of talks) expect(said.some(({ text }) => placesOf(text).length > 0), id).toBe(id.startsWith('hello-'));
  });

  it('keeps to three to five short sentences a stage', () => {
    for (const { id, said } of talks.filter(({ id }) => id.startsWith('stage-'))) {
      expect(said.length, id).toBeGreaterThanOrEqual(3);
      expect(said.length, id).toBeLessThanOrEqual(5);
      for (const { text } of said) expect(text.length, text).toBeLessThanOrEqual(110);
    }
  });

  it('has a machine shown near to while the guide talks on (tests/scene/guide/closeUps.test.ts holds the pictures)', () => {
    const said = talks.find(({ id }) => id === 'stage-3')?.said ?? [];
    expect(said.map(({ close }) => close)).toContain('homogenizer');
    expect(said[0]?.close, 'the guide comes first').toBeNull();
  });

  it('shows only machines for which the 3D view has a place, all of them, and the first one first', () => {
    for (const id of STAGE_IDS) {
      const said = talks.find((talk) => talk.id === `stage-${id}`)?.said ?? [];
      const shown = [...new Set(said.flatMap(({ point }) => (point === null ? [] : [point])))];
      expect(shown, `stage ${id}`).toEqual(Object.keys(SHOTS[id]));
    }
  });
});

describe('the guide’s recordings (assets/guide/join.py)', () => {
  it.each(EACH)('have every talk of %s in %s, each sentence after the one before', (guide, lang) => {
    expect(Object.keys(madeBy(guide, lang)).sort()).toEqual(talks.map(({ id }) => id).sort());
    for (const talk of talks) {
      const { startsS, lengthS, mouth, url } = recordingOf(talk, guide, lang);
      expect(url, talk.id).toMatch(/\.mp3\?v=[0-9a-f]{8}$/);
      expect(startsS, talk.id).toHaveLength(talk.said.length);
      const ends = [...startsS.slice(1), lengthS];
      startsS.forEach((startS, n) => {
        const longS = ends[n] - startS;
        expect(longS, `${lang} ${talk.id}, sentence ${n + 1}`).toBeGreaterThan(1);
        expect(longS, `${lang} ${talk.id}, sentence ${n + 1}`).toBeLessThan(16);
      });
      expect(mouth, talk.id).toMatch(/^\d+$/);
      expect(Math.abs(mouth.length - lengthS * MOUTH_HZ), talk.id).toBeLessThanOrEqual(1);
      expect(mouth, `${lang} ${talk.id}: the mouth opens wide`).toMatch(/[789]/);
    }
  });

  it.each(EACH)('have the file of every talk of %s in %s, the one the manifest was written for, and no other', (guide, lang) => {
    const made = madeBy(guide, lang);
    for (const [id, { hash }] of Object.entries(made)) {
      const file = new URL(`audio/guide/${guide}/${lang}/${id}.mp3`, PUBLIC);
      expect(existsSync(file), file.pathname).toBe(true);
      expect(shortHash(readFileSync(file)), id).toBe(hash);
    }
    expect(readdirSync(new URL(`audio/guide/${guide}/${lang}/`, PUBLIC)).sort()).toEqual(Object.keys(made).map((id) => `${id}.mp3`).sort());
  });

  it('lie in a folder for each guide, and nowhere else', () => {
    expect(readdirSync(new URL('audio/guide/', PUBLIC)).sort()).toEqual([...GUIDE_IDS].sort());
  });

  it.each(EACH)('have %s say in %s what the card shows: a line whose words changed has been recorded again', (guide, lang) => {
    const khmerOf = { ...screenJson, ...khmerJson } as Readonly<Record<string, string>>;
    const inLang = (text: string): string => (lang === 'km' ? (khmerOf[text] ?? '') : text);
    const old = talks.filter(({ id, said }) => {
      const words = said.map(({ text }) => fill(parsePieces(inLang(text)), [inLang(GUIDE_NAMES[guide])])).join('\n');
      return madeBy(guide, lang)[id]?.words !== shortHash(words);
    });
    expect(old.map(({ id }) => id), 'record these talks again (assets/guide/README.md)').toEqual([]);
  });

  it.each(EACH)('take %s as long in %s as the buttons, the start screen and About say: 4 to 5 minutes for the UHT line, about 3 for each of the others', (guide, lang) => {
    // From one stage's last word to the next one's first: a breath, the flight, the wide view and the way down to the guide.
    const BETWEEN_S = 5.5;
    const minutes = (line: LineId): number => {
      const stops = stopsOf(line, stagesOf(line));
      return stops.reduce((sumS, stop) => stop.talks.reduce((s, talk) => s + recordingOf(talk, guide, lang).lengthS, sumS + BETWEEN_S), 0) / 60;
    };
    expect(minutes('uht')).toBeGreaterThan(4);
    expect(minutes('uht')).toBeLessThan(5);
    for (const line of ['yogurt', 'scm'] as const) expect(Math.round(minutes(line)), line).toBe(3);
    expect(TOUR_MINUTES).toEqual({ uht: '4–5', yogurt: '3', scm: '3' });
  });

  it.each(EACH)('stay light: a talk of %s in %s under 250 kB, all of them under 4.5 MB', (guide, lang) => {
    const sizes = Object.keys(madeBy(guide, lang)).map((id) => statSync(new URL(`audio/guide/${guide}/${lang}/${id}.mp3`, PUBLIC)).size);
    expect(Math.max(...sizes)).toBeLessThan(250_000);
    expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThan(4_500_000);
  });
});

describe('the way in a recording', () => {
  const recording: Recording = { url: '', lengthS: 9, startsS: [0.1, 3, 6], mouth: '0369' };

  it('finds the sentence that is said', () => {
    expect([0, 0.1, 2.99, 3, 5.9, 6, 100].map((atS) => saidAt(recording, atS))).toEqual([0, 0, 0, 1, 1, 2, 2]);
  });

  it('opens the mouth smoothly from one digit to the next, and shuts it after the last', () => {
    expect(mouthAt(recording, 0)).toBe(0);
    expect(mouthAt(recording, 1 / MOUTH_HZ)).toBeCloseTo(1 / 3);
    expect(mouthAt(recording, 1.5 / MOUTH_HZ)).toBeCloseTo(0.5);
    expect(mouthAt(recording, 3 / MOUTH_HZ)).toBeCloseTo(1);
    expect(mouthAt(recording, 20)).toBe(0);
  });

  it('gives a talk without a recording the time that its words take to read', () => {
    const { startsS, lengthS, url } = recordingOf({ id: 'none', said: [{ text: 'x'.repeat(14), point: null, close: null, greets: false }, { text: 'x'.repeat(28), point: null, close: null, greets: false }] }, 'vina', 'en');
    expect(url).toBe('');
    expect(startsS).toEqual([0, 2.2]);
    expect(lengthS).toBeCloseTo(5.4);
  });
});

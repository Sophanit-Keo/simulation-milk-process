// What Dara says (phase 35, D47): his script, its recordings in both languages, and how the screen finds its way in them.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LINE_IDS, lineOfStage, STAGE_IDS, type LineId } from '../../../src/contracts';
import guideJson from '../../../src/data/guide.json';
import voiceJson from '../../../src/data/guideVoice.json';
import { LANGS } from '../../../src/i18n';
import khmerJson from '../../../src/i18n/km/guide.json';
import { SHOTS } from '../../../src/scene/guide/shots';
import { MOUTH_HZ, mouthAt, recordingOf, saidAt, stopsOf, type Recording } from '../../../src/ui/guide/talks';

const PUBLIC = new URL('../../../public/', import.meta.url);
const stagesOf = (line: LineId) => STAGE_IDS.filter((id) => lineOfStage(id) === line);
const shortHash = (what: string | Buffer): string => createHash('sha256').update(what).digest('hex').slice(0, 8);
const talks = LINE_IDS.flatMap((line) => stopsOf(line, stagesOf(line)).flatMap((stop) => stop.talks));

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

  it('keeps to three to five short sentences a stage', () => {
    for (const { id, said } of talks.filter(({ id }) => id.startsWith('stage-'))) {
      expect(said.length, id).toBeGreaterThanOrEqual(3);
      expect(said.length, id).toBeLessThanOrEqual(5);
      for (const { text } of said) expect(text.length, text).toBeLessThanOrEqual(110);
    }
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
  it.each(LANGS)('has every talk in %s, each sentence after the one before', (lang) => {
    expect(Object.keys(voiceJson[lang]).sort()).toEqual(talks.map(({ id }) => id).sort());
    for (const talk of talks) {
      const { startsS, lengthS, mouth, url } = recordingOf(talk, lang);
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
      expect(mouth, `${lang} ${talk.id}: his mouth opens wide`).toMatch(/[789]/);
    }
  });

  it.each(LANGS)('has the file of every talk in %s, the one the manifest was written for, and no other', (lang) => {
    for (const [id, { hash }] of Object.entries(voiceJson[lang])) {
      const file = new URL(`audio/guide/${lang}/${id}.mp3`, PUBLIC);
      expect(existsSync(file), file.pathname).toBe(true);
      expect(shortHash(readFileSync(file)), id).toBe(hash);
    }
    expect(readdirSync(new URL(`audio/guide/${lang}/`, PUBLIC)).sort()).toEqual(Object.keys(voiceJson[lang]).map((id) => `${id}.mp3`).sort());
  });

  it.each(LANGS)('says in %s what the card shows: a line whose words changed has been recorded again', (lang) => {
    const khmerOf = khmerJson as Readonly<Record<string, string>>;
    const old = talks.filter(({ id, said }) => {
      const words = said.map(({ text }) => (lang === 'km' ? khmerOf[text] : text)).join('\n');
      return (voiceJson[lang] as Readonly<Record<string, { words: string }>>)[id]?.words !== shortHash(words);
    });
    expect(old.map(({ id }) => id), 'record these talks again (assets/guide/README.md)').toEqual([]);
  });

  it.each(LANGS)('takes as long in %s as the buttons and About say: 4 to 5 minutes for the UHT line, about 3 for each of the others', (lang) => {
    // From one stage's last word to the next one's first: his breath, the flight, the wide view and the way down to him.
    const BETWEEN_S = 5.5;
    const minutes = (line: LineId): number => {
      const stops = stopsOf(line, stagesOf(line));
      return stops.reduce((sumS, stop) => stop.talks.reduce((s, talk) => s + recordingOf(talk, lang).lengthS, sumS + BETWEEN_S), 0) / 60;
    };
    expect(minutes('uht')).toBeGreaterThan(4);
    expect(minutes('uht')).toBeLessThan(5);
    for (const line of ['yogurt', 'scm'] as const) expect(Math.round(minutes(line)), line).toBe(3);
  });

  it.each(LANGS)('stays light: a talk in %s under 250 kB, all of them under 4 MB', (lang) => {
    const sizes = Object.keys(voiceJson[lang]).map((id) => statSync(new URL(`audio/guide/${lang}/${id}.mp3`, PUBLIC)).size);
    expect(Math.max(...sizes)).toBeLessThan(250_000);
    expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThan(4_000_000);
  });
});

describe('the way in a recording', () => {
  const recording: Recording = { url: '', lengthS: 9, startsS: [0.1, 3, 6], mouth: '0369' };

  it('finds the sentence he says', () => {
    expect([0, 0.1, 2.99, 3, 5.9, 6, 100].map((atS) => saidAt(recording, atS))).toEqual([0, 0, 0, 1, 1, 2, 2]);
  });

  it('opens his mouth smoothly from one digit to the next, and shuts it after the last', () => {
    expect(mouthAt(recording, 0)).toBe(0);
    expect(mouthAt(recording, 1 / MOUTH_HZ)).toBeCloseTo(1 / 3);
    expect(mouthAt(recording, 1.5 / MOUTH_HZ)).toBeCloseTo(0.5);
    expect(mouthAt(recording, 3 / MOUTH_HZ)).toBeCloseTo(1);
    expect(mouthAt(recording, 20)).toBe(0);
  });

  it('gives a talk without a recording the time that its words take to read', () => {
    const { startsS, lengthS, url } = recordingOf({ id: 'none', said: [{ text: 'x'.repeat(14), point: null, greets: false }, { text: 'x'.repeat(28), point: null, greets: false }] }, 'en');
    expect(url).toBe('');
    expect(startsS).toEqual([0, 2.2]);
    expect(lengthS).toBeCloseTo(5.4);
  });
});

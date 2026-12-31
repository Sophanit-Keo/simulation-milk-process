// What the tests of the guided tours share (guide.spec.ts, start.spec.ts): the script in both languages, the guide's card, the
// voice that is heard, and the guide in the 3D view.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import type { GuideId } from '../src/contracts';
import type { Lang } from '../src/i18n';
import { GUIDE_NAME_KEY, GUIDE_NAMES } from '../src/ui/guideChoice';
import { expect } from './fixtures';

interface Recording {
  hash: string;
  lengthS: number;
  startsS: number[];
}
const readJson = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T;
export const { talks: TALKS } = readJson<{ talks: Record<string, { text: string; point?: string; close?: string }[]> }>('../src/data/guide.json');
export const RECORDINGS = readJson<Record<GuideId, Record<Lang, Record<string, Recording>>>>('../src/data/guideVoice.json');
const KHMER = Object.assign({}, ...['screen', 'stages', 'start', 'guide'].map((name) => readJson(`../src/i18n/km/${name}.json`))) as Readonly<Record<string, string>>;
/** A text of the screen in one of the languages. */
export const inLang = (text: string, lang: Lang): string => (lang === 'km' ? (KHMER[text] ?? '') : text);
/** A line of the script, as the guide's card shows it. */
export const lineOf = (talk: string, index = 0, lang: Lang = 'en', guide: GuideId = 'vina'): string =>
  inLang(TALKS[talk]?.[index]?.text ?? '', lang).replace('{0}', inLang(GUIDE_NAMES[guide], lang));

export const card = (page: Page) => page.getByTestId('guide-card');
export const said = (page: Page) => page.getByTestId('guide-said');
export const step = (page: Page) => page.getByTestId('guide-step');
/** Presses a button of the card. */
export const press = (page: Page, wish: string) => page.getByTestId(`guide-${wish}`).click();

interface VoiceWindow {
  spoken?: HTMLAudioElement;
}
/** Lets the test see the element that the voice comes from. Call it before the page opens. */
export const listenIn = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    window.Audio = new Proxy(window.Audio, {
      construct: (make, how) => ((window as unknown as VoiceWindow).spoken = Reflect.construct(make, how) as HTMLAudioElement),
    });
  });
/** What the element does: where it is in the recording and how long that is; `null` while it holds none: the guide has said nothing yet, or has gone. */
export const voice = (page: Page) =>
  page.evaluate(() => {
    const { spoken } = window as unknown as VoiceWindow;
    return spoken?.src.startsWith('blob:') ? { atS: spoken.currentTime, lengthS: spoken.duration, silent: spoken.paused } : null;
  });
/** Waits until the guide is heard, in a recording as long as theirs of this talk. */
export async function expectHeard(page: Page, talk: string, lang: Lang, guide: GuideId = 'vina'): Promise<void> {
  const { lengthS } = RECORDINGS[guide][lang][talk] ?? { lengthS: NaN };
  await expect.poll(async () => (await voice(page))?.lengthS ?? 0, { message: `${guide}'s recording of ${talk} (${lang})`, timeout: 15_000 }).toBeCloseTo(lengthS, 0);
  const before = await voice(page);
  await expect.poll(async () => ((await voice(page))?.atS ?? 0) - (before?.atS ?? 0), { message: 'it plays' }).toBeGreaterThan(0.2);
  expect((await voice(page))?.silent).toBe(false);
}

interface GuideHook {
  guide(): { who: GuideId | null; phase: string; stage: number | null; camera: boolean; machineId: string | null; closeUp: string | null } | null;
  drawCalls(): number;
}
/** The guide in the 3D view of a page with ?debug: who, where, and whether the camera is with them. */
export const guideIn3d = (page: Page) => page.evaluate(() => (window as unknown as { __scene: GuideHook }).__scene.guide());
/** What the view of the whole plant may draw (stages.spec.ts), beside the guide too. */
export const DRAW_CALL_CEILING = 400;
export const drawCalls = (page: Page) => page.evaluate(() => (window as unknown as { __scene: GuideHook }).__scene.drawCalls());
/** The page of a viewer who has picked this guide before. */
export const withGuide = (page: Page, guide: GuideId): Promise<unknown> => page.addInitScript(([key, id]) => localStorage.setItem(key, id), [GUIDE_NAME_KEY, guide]);

// The tour that Dara leads (phase 35, D45–D47) in the browser: he comes to each stage and explains it by voice in English or
// Khmer, with his words on the card; the buttons and keys of the card, the switch of language in mid-sentence, the camera
// given back to him; the captions for whoever would rather read; and what is loaded when. Where he walks, what the camera
// shows and what he says are the unit tests' (tests/scene/guide/, tests/ui/guide/, tests/i18n/).
//
// What does not need the 3D view is tried on the page without it, where he speaks at once and nothing takes long.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { ALL_STAGES, clockTimeS, covered, expectOverview, railButton, showOnRail, viewport, waitForClock, waitForScene, without3d } from './helpers';

type Lang = 'en' | 'km';
interface Recording {
  hash: string;
  lengthS: number;
  startsS: number[];
}
const readJson = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T;
const { talks: TALKS } = readJson<{ talks: Record<string, { text: string; point?: string }[]> }>('../src/data/guide.json');
const RECORDINGS = readJson<Record<Lang, Record<string, Recording>>>('../src/data/guideVoice.json');
const KHMER = readJson<Record<string, string>>('../src/i18n/km/guide.json');
const STAGES_KHMER = readJson<Record<string, string>>('../src/i18n/km/stages.json');
/** A line of the script, as the card shows it. */
const lineOf = (talk: string, index = 0, lang: Lang = 'en'): string => {
  const text = TALKS[talk]?.[index]?.text ?? '';
  return lang === 'km' ? (KHMER[text] ?? '') : text;
};
const nameOf = (stage: number): string => ALL_STAGES.find(({ id }) => id === stage)?.name ?? '';

const card = (page: Page) => page.getByTestId('guide-card');
const said = (page: Page) => page.getByTestId('guide-said');
const step = (page: Page) => page.getByTestId('guide-step');
const press = (page: Page, wish: string) => page.getByTestId(`guide-${wish}`).click();

interface VoiceWindow {
  spoken?: HTMLAudioElement;
}
/** Lets the test see the element that he speaks with. Call it before the page opens. */
const listenIn = (page: Page): Promise<unknown> =>
  page.addInitScript(() => {
    window.Audio = new Proxy(window.Audio, {
      construct: (make, how) => ((window as unknown as VoiceWindow).spoken = Reflect.construct(make, how) as HTMLAudioElement),
    });
  });
/** What the element does: where it is in the recording and how long that is; `null` while it holds none: he has said nothing yet, or has gone. */
const voice = (page: Page) =>
  page.evaluate(() => {
    const { spoken } = window as unknown as VoiceWindow;
    return spoken?.src.startsWith('blob:') ? { atS: spoken.currentTime, lengthS: spoken.duration, silent: spoken.paused } : null;
  });
/** Waits until he is heard, in a recording as long as this talk's. */
async function expectHeard(page: Page, talk: string, lang: Lang): Promise<void> {
  const { lengthS } = RECORDINGS[lang][talk] ?? { lengthS: NaN };
  await expect.poll(async () => (await voice(page))?.lengthS ?? 0, { message: `the recording of ${talk} (${lang})`, timeout: 15_000 }).toBeCloseTo(lengthS, 0);
  const before = await voice(page);
  await expect.poll(async () => ((await voice(page))?.atS ?? 0) - (before?.atS ?? 0), { message: 'it plays' }).toBeGreaterThan(0.2);
  expect((await voice(page))?.silent).toBe(false);
}

interface GuideHook {
  guide(): { phase: string; stage: number | null; camera: boolean; machineId: string | null } | null;
  drawCalls(): number;
}
/** What the view of the whole plant may draw (stages.spec.ts), beside him too. */
const DRAW_CALL_CEILING = 400;
const drawCalls = (page: Page) => page.evaluate(() => (window as unknown as { __scene: GuideHook }).__scene.drawCalls());
/** Whether the name of the machine he shows lies under the buttons over the 3D view; null while no machine is named. */
const nameUnderButtons = (page: Page) =>
  page.evaluate(() => {
    const [name, buttons] = ['.equipment-label.is-meant', '.view-tools'].map((what) => document.querySelector(what)?.getBoundingClientRect());
    if (!name?.width || !buttons?.width) return null;
    return name.left < buttons.right && buttons.left < name.right && name.top < buttons.bottom && buttons.top < name.bottom;
  });
const dara = (page: Page) => page.evaluate(() => (window as unknown as { __scene: GuideHook }).__scene.guide());

/** Opens the page without the 3D view, in one of the languages. */
async function openFlat(page: Page, lang: Lang = 'en'): Promise<void> {
  await without3d(page);
  await listenIn(page);
  await page.goto(`/?lang=${lang}`);
  await waitForClock(page);
}

test('Dara comes to a stage, says hello, and shows its machines one by one, with his voice and the words on the card', async ({ page }) => {
  test.setTimeout(240_000);
  await listenIn(page);
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  expect(await dara(page), 'he is not there before he is asked').toBeNull();
  await page.getByTestId('tour-dara').click();
  await expect(card(page)).toBeVisible();
  await expect(page.getByTestId('tour-dara'), 'he is here, so nobody need call him').toBeHidden();
  await expect(page.getByTestId('tour')).toHaveAttribute('aria-pressed', 'true');
  await expect(said(page), 'the stage’s name stands on the card while he comes').toHaveText(nameOf(1));
  await expect.poll(async () => (await dara(page))?.phase, { message: 'he walks in', timeout: 60_000 }).toBe('there');
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await expect(step(page)).toHaveText(`Stage 1 · ${nameOf(1)}`);
  await expect(viewport(page)).toHaveAttribute('data-focus-stage', '1');
  await expectHeard(page, 'hello-uht', 'en');
  await expect(said(page), 'the words go with the recording').toHaveText(lineOf('hello-uht', 1), { timeout: 20_000 });

  // The next press leaves the hello for the stage itself. He goes from machine to machine, the camera with him.
  await press(page, 'next');
  for (const [index, { text, point }] of (TALKS['stage-1'] ?? []).entries()) {
    await expect(said(page), `sentence ${index + 1}`).toHaveText(text, { timeout: 30_000 });
    if (point) {
      await expect.poll(async () => (await dara(page))?.machineId, { message: `he goes to ${point}`, timeout: 20_000 }).toBe(point);
      await expect.poll(() => nameUnderButtons(page), { message: `the name of ${point} can be read` }).toBe(false);
    }
    expect((await dara(page))?.camera, 'the camera goes with him').toBe(true);
    expect(await drawCalls(page), 'draw calls beside him').toBeLessThanOrEqual(DRAW_CALL_CEILING);
  }
  // Then on to the next stage, without anybody pressing anything.
  await expect(step(page)).toHaveText(/^Stage 2/, { timeout: 40_000 });
  await expect(viewport(page)).toHaveAttribute('data-focus-stage', '2', { timeout: 40_000 });
  await press(page, 'stop');
  await expect(card(page)).toBeHidden();
  await expect(page.getByTestId('tour')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await dara(page))?.phase, { message: 'he walks off', timeout: 30_000 }).toBe('away');
  await expect(viewport(page), 'the stage stays in view').toHaveAttribute('data-focus-stage', '2', { timeout: 40_000 });
});

test('whoever turns the view takes the camera from him; “Back to Dara” gives it back', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  await page.addStyleTag({ content: '.lil-gui { display: none !important }' });
  await page.getByTestId('tour').click();
  await expect.poll(async () => (await dara(page))?.camera, { message: 'the camera is his', timeout: 60_000 }).toBe(true);
  await expect(page.getByTestId('guide-follow')).toBeHidden();
  const box = await viewport(page).boundingBox();
  if (!box) throw new Error('no 3D view');
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.42, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByTestId('guide-follow')).toBeVisible();
  expect((await dara(page))?.camera, 'the viewer’s').toBe(false);
  await expect(card(page), 'he goes on').toBeVisible();
  await press(page, 'follow');
  await expect(page.getByTestId('guide-follow')).toBeHidden();
  await expect.poll(async () => (await dara(page))?.camera, { message: 'his again', timeout: 20_000 }).toBe(true);
  // The whole plant ends the tour, and the camera goes home.
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await expectOverview(page);
});

test('his card: next, back, pause and his voice, by button and by key, while the clock’s keys stay the plant’s', async ({ page }) => {
  await openFlat(page);
  await page.getByTestId('tour').click();
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await press(page, 'next'); // from the hello to the stage
  await expect(said(page)).toHaveText(lineOf('stage-1'));
  await press(page, 'next');
  await expect(step(page)).toHaveText(`Stage 2 · ${nameOf(2)}`);
  await expect(said(page)).toHaveText(lineOf('stage-2'));
  await expect(railButton(page, 2), 'the rail and the panel go with him').toHaveAttribute('aria-current', /.+/);
  await expect(page.getByTestId('panel-title')).toHaveText(nameOf(2));
  await page.keyboard.press('ArrowRight');
  await expect(step(page)).toHaveText(`Stage 3 · ${nameOf(3)}`);
  await page.keyboard.press('ArrowLeft'); // he has only begun: the stage before
  await expect(step(page)).toHaveText(`Stage 2 · ${nameOf(2)}`);
  await expect(said(page)).toHaveText(lineOf('stage-2', 1), { timeout: 20_000 });
  await press(page, 'back'); // well into it: this one again
  await expect(said(page)).toHaveText(lineOf('stage-2'));
  await expect(step(page)).toHaveText(`Stage 2 · ${nameOf(2)}`);
  await expectHeard(page, 'stage-2', 'en');

  await page.keyboard.press('p');
  const pause = page.getByTestId('guide-pause');
  await expect(pause).toHaveAccessibleName('Let Dara go on');
  const stoppedAt = await voice(page);
  expect(stoppedAt?.silent).toBe(true);
  await page.waitForTimeout(1_000);
  expect((await voice(page))?.atS, 'he waits').toBeCloseTo(stoppedAt?.atS ?? NaN, 2);
  await press(page, 'pause');
  await expect(pause).toHaveAccessibleName('Pause Dara');
  await expect.poll(async () => (await voice(page))?.atS, { message: 'he goes on where he stopped' }).toBeGreaterThan(stoppedAt?.atS ?? NaN);

  // Space and the digits are the plant's, as ever.
  await page.keyboard.press('Space');
  await expect(page.getByTestId('pause')).toHaveAttribute('aria-pressed', 'true');
  await expect(pause, 'he talks on').toHaveAccessibleName('Pause Dara');
  await page.keyboard.press('Space');

  // Without his voice he goes on in the same time, in words; and so he does on the next visit.
  await press(page, 'sound');
  await expect(page.getByTestId('guide-sound')).toHaveAttribute('aria-pressed', 'false');
  expect((await voice(page))?.silent).toBe(true);
  await expect(said(page)).toHaveText(lineOf('stage-2', 2), { timeout: 30_000 });
  await page.reload();
  await waitForClock(page);
  await page.getByTestId('tour').click();
  await expect(page.getByTestId('guide-sound')).toHaveAttribute('aria-pressed', 'false');
  await expect(said(page)).toHaveText(lineOf('hello-uht', 1), { timeout: 20_000 });
  expect(await voice(page), 'not a sound').toBeNull();
  await press(page, 'sound');
  await expectHeard(page, 'hello-uht', 'en');
});

test('the other language in mid-tour: he goes on with the same sentence, in the other voice, and the plant runs on', async ({ page }) => {
  await openFlat(page);
  await page.getByTestId('tour-yogurt').dispatchEvent('click');
  await press(page, 'next');
  await expect(said(page)).toHaveText(lineOf('stage-11', 1), { timeout: 20_000 });
  const timeS = await clockTimeS(page);
  await press(page, 'lang');
  await expect(page.locator('html')).toHaveAttribute('lang', 'km');
  await expect(said(page)).toHaveText(lineOf('stage-11', 1, 'km'));
  await expectHeard(page, 'stage-11', 'km');
  expect((await voice(page))?.atS, 'from this sentence on').toBeGreaterThan((RECORDINGS.km['stage-11']?.startsS[1] ?? NaN) - 0.1);
  expect(await clockTimeS(page), 'the plant has run on').toBeGreaterThanOrEqual(timeS);
  await expect(page.getByTestId('tour-yogurt')).toHaveAttribute('aria-pressed', 'true');
  await expect(said(page)).toHaveText(lineOf('stage-11', 2, 'km'), { timeout: 20_000 });
  // Paused, he stays so in the other language too.
  await press(page, 'pause');
  await press(page, 'lang');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(said(page)).toHaveText(lineOf('stage-11', 2));
  await expect(page.getByTestId('guide-pause')).toHaveAccessibleName('Let Dara go on');
  await press(page, 'pause');
  await expectHeard(page, 'stage-11', 'en');
});

test('captions only, and Dara called back: the choice holds for the next tour and the next visit, and the buttons say it', async ({ page }) => {
  await openFlat(page);
  const milk = page.getByTestId('tour');
  await expect(milk).toHaveAttribute('title', /^Dara shows you stages 1 to 10/);
  await milk.click();
  await press(page, 'next');
  await press(page, 'next');
  await expect(step(page)).toHaveText(`Stage 2 · ${nameOf(2)}`);
  await press(page, 'captions');
  await expect(card(page)).toBeHidden();
  const caption = page.getByTestId('tour-caption');
  await expect(caption.locator('.tour-step'), 'from the same stage on').toHaveText(`Stage 2 of 10 · ${nameOf(2)}`);
  await expect(milk).toHaveAttribute('title', /^Guided tour: stages 1 to 10 with a caption each/);
  await expect(page.getByTestId('tour-scm')).toHaveAttribute('title', /stages 17 to 22 with a caption each/);
  expect(await voice(page), 'and he is silent').toBeNull();
  await page.getByTestId('tour-stop').click();
  await page.reload();
  await waitForClock(page);
  await milk.click();
  await expect(caption).toBeVisible();
  await expect(card(page)).toBeHidden();
  await page.getByTestId('tour-guide').click();
  await expect(caption).toBeHidden();
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await expect(milk).toHaveAttribute('title', /^Dara shows you stages 1 to 10/);
  await milk.click(); // the button that began the tour ends it
  await expect(card(page)).toBeHidden();
  await expect(milk).toHaveAttribute('aria-pressed', 'false');
});

test('he goes to the stage that is picked; another line’s stage, or the whole plant, ends the tour; the last stage ends with goodbye', async ({ page }) => {
  await openFlat(page);
  await railButton(page, 5).click();
  await page.getByTestId('tour-dara').click(); // the open stage is the milk's: so is the tour
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await railButton(page, 10).click();
  await expect(step(page)).toHaveText(`Stage 10 · ${nameOf(10)}`);
  await expect(said(page)).toHaveText(lineOf('stage-10'));
  await showOnRail(page, 12);
  await railButton(page, 12).click();
  await expect(card(page)).toBeHidden();
  await expect(page.getByTestId('panel-title')).toHaveText(nameOf(12));

  await page.getByTestId('tour-dara').click(); // the yogurt line's, for its stage is open
  await expect(said(page)).toHaveText(lineOf('hello-yogurt'));
  await expect(page.getByTestId('tour-yogurt')).toHaveAttribute('aria-pressed', 'true');
  await railButton(page, 16).click();
  await expect(said(page)).toHaveText(lineOf('stage-16'));
  await press(page, 'next'); // no stage is left: he goes on to his goodbye
  await expect(said(page)).toHaveText(lineOf('bye-yogurt'));
  await expect(page.locator('.guide-stops')).toHaveAttribute('aria-label', 'Stop 6 of 6');
  await expect(card(page), 'then the tour is over').toBeHidden({ timeout: 30_000 });
  await expect(page.getByTestId('tour-yogurt')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('panel-title'), 'and the whole plant is shown').toHaveText('Select a stage');

  await page.getByTestId('tour-dara').click(); // nothing open: the first line's
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
});

test('nothing of him is loaded before he is called, and then only his first words, in one language', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  const his = (): string[] => asked.filter((path) => /\/guide(\/|\.css|Voice|\.json)/.test(path));
  await openFlat(page);
  expect(his()).toEqual([]);
  await page.getByTestId('tour').click();
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await expect.poll(() => his().filter((path) => path.endsWith('.mp3'))).toEqual(['/audio/guide/en/hello-uht.mp3', '/audio/guide/en/stage-1.mp3']);
});

test('where his part cannot load, the tour shows its captions instead', async ({ page, pageProblems }) => {
  await page.route(/\/guide\/guideTour/, (route) => route.abort());
  await openFlat(page);
  await page.getByTestId('tour').click();
  await expect(page.getByTestId('tour-caption')).toBeVisible();
  await expect(page.getByTestId('guide-wait')).toBeHidden();
  await expect(page.getByTestId('tour')).toHaveAttribute('aria-pressed', 'true');
  // The cut line and what the page says of it are the test's doing.
  await expect.poll(() => pageProblems.length).toBeGreaterThan(0);
  expect(pageProblems.filter((problem) => !/guide\/guideTour|The tour guide could not load|ERR_FAILED/.test(problem))).toEqual([]);
  pageProblems.length = 0;
});

test('where a recording cannot be had, he goes on in words', async ({ page, pageProblems }) => {
  await page.route(/\.mp3/, (route) => route.abort());
  await openFlat(page);
  await page.getByTestId('tour').click();
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await expect(said(page)).toHaveText(lineOf('hello-uht', 1), { timeout: 20_000 });
  await expect(said(page), 'on to the stage').toHaveText(lineOf('stage-1'), { timeout: 30_000 });
  expect(pageProblems.filter((problem) => !/\.mp3|goes on without a voice|ERR_FAILED/.test(problem))).toEqual([]);
  pageProblems.length = 0;
});

/** What may lie over the 3D view beside his card. */
const VIEW_PARTS = '.view-tools > .btn, .view > .overlay';
for (const lang of ['en', 'km'] as const)
  test(`his card (${lang}) covers nothing and every sentence has its room on it, from a desk’s window to a phone’s`, async ({ page }) => {
    await openFlat(page, lang);
    await page.getByTestId('scenario-menu').click();
    await page.locator('#scenario-menu-list [data-scenario="uhtTempDrop"]').click(); // with the banner above it
    await page.getByTestId('tour').click();
    await expect(said(page)).toHaveText(lineOf('hello-uht', 0, lang));
    await press(page, 'pause');
    const sentences = Object.values(TALKS).flatMap((lines) => lines.map(({ text }) => (lang === 'km' ? (KHMER[text] ?? '') : text)));
    expect(sentences.length).toBeGreaterThan(90);
    const names = ALL_STAGES.map(({ name }) => (lang === 'km' ? (STAGES_KHMER[name] ?? '') : name)); // on the card while he comes
    for (const [width, height] of [[1440, 900], [1280, 720], [1024, 768], [844, 390], [768, 1024], [390, 844], [360, 740]] as const) {
      await page.setViewportSize({ width, height });
      const size = `${width} × ${height}`;
      await expect.poll(() => covered(page, VIEW_PARTS, '.view'), { message: size }).toEqual([]);
      // Each sentence in turn: the card grows for a long one, stays in the view and leaves most of it to the picture.
      const cramped = await card(page).evaluate((root, [texts, titles]) => {
        const words = root.querySelector<HTMLElement>('.guide-said');
        const view = root.parentElement;
        if (!words || !view) return ['no card'];
        const own = words.textContent;
        const isCramped = (text: string): boolean => {
          words.textContent = text;
          const { top, bottom, height } = root.getBoundingClientRect();
          const box = view.getBoundingClientRect();
          return words.scrollWidth > words.clientWidth || words.scrollHeight > words.clientHeight + 1 || top < box.top || bottom > box.bottom || height > box.height * 0.55;
        };
        const found = texts.filter(isCramped);
        words.classList.add('guide-title');
        found.push(...titles.filter(isCramped));
        words.classList.remove('guide-title');
        words.textContent = own;
        return found;
      }, [sentences, names] as const);
      expect(cramped, size).toEqual([]);
    }
  });

test('with motion reduced he stands there at once, and the camera neither glides nor sways', async ({ page }) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  const phases = page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const seen: string[] = [];
        const look = (): void => {
          const phase = (window as unknown as { __scene: GuideHook }).__scene.guide()?.phase;
          if (phase && seen.at(-1) !== phase) seen.push(phase);
          if (phase === 'there') resolve(seen);
          else requestAnimationFrame(look);
        };
        look();
      }),
  );
  await page.getByTestId('tour').click();
  expect(await phases, 'he does not walk in').not.toContain('leaving');
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  expect((await dara(page))?.camera).toBe(true);
});

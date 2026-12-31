// The tour that a guide leads, Vina or Dara (phases 35 and 36, D45–D47 and D49), in the browser: they come to each stage and
// explain it by voice in English or Khmer, with the words on the card; the buttons and keys of the card, the switch of
// language in mid-sentence, the camera given back to them; the captions for whoever would rather read; and what is loaded
// when. Where they walk, what the camera shows and what they say are the unit tests' (tests/scene/guide/, tests/ui/guide/,
// tests/i18n/). Here the tours begin on the rail, in the window: from the start screen to the full screen is start.spec.ts.
//
// What does not need the 3D view is tried on the page without it, where they speak at once and nothing takes long.
import type { Page } from '@playwright/test';
import type { Lang } from '../src/i18n';
import { expect, test } from './fixtures';
import { card, DRAW_CALL_CEILING, drawCalls, expectHeard, guideIn3d, inLang, lineOf, listenIn, press, RECORDINGS, said, step, TALKS, voice, withGuide } from './guideHelpers';
import { ALL_STAGES, clockTimeS, covered, expectOverview, railButton, showOnRail, viewLuminance, viewport, waitForClock, waitForScene, without3d } from './helpers';

const nameOf = (stage: number): string => ALL_STAGES.find(({ id }) => id === stage)?.name ?? '';

/** Whether the name of the machine that is shown lies under the buttons over the 3D view; null while no machine is named. */
const nameUnderButtons = (page: Page) =>
  page.evaluate(() => {
    const [name, buttons] = ['.equipment-label.is-meant', '.view-tools'].map((what) => document.querySelector(what)?.getBoundingClientRect());
    if (!name?.width || !buttons?.width) return null;
    return name.left < buttons.right && buttons.left < name.right && name.top < buttons.bottom && buttons.top < name.bottom;
  });
/** Opens the page without the 3D view, in one of the languages. */
async function openFlat(page: Page, lang: Lang = 'en'): Promise<void> {
  await without3d(page);
  await listenIn(page);
  await page.goto(`/?plant&lang=${lang}`);
  await waitForClock(page);
}

test('Vina comes to a stage, says hello, and shows its machines one by one, with her voice and the words on the card', async ({ page }) => {
  test.setTimeout(240_000);
  await listenIn(page);
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  expect(await guideIn3d(page), 'she is not there before she is asked').toBeNull();
  await expect(page.getByTestId('guided-tour')).toBeVisible();
  await page.getByTestId('tour').click(); // without a choice it is she who comes
  await expect(card(page)).toBeVisible();
  await expect(page.getByTestId('guided-tour'), 'a guide is here, so nobody need call one').toBeHidden();
  await expect(page.getByTestId('tour')).toHaveAttribute('aria-pressed', 'true');
  await expect(said(page), 'the stage’s name stands on the card while she comes').toHaveText(nameOf(1));
  await expect.poll(async () => (await guideIn3d(page))?.phase, { message: 'she walks in', timeout: 60_000 }).toBe('there');
  expect((await guideIn3d(page))?.who).toBe('vina');
  await expect(card(page).locator('.guide-name')).toHaveText('Vina');
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await expect(step(page)).toHaveText(`Stage 1 · ${nameOf(1)}`);
  await expect(viewport(page)).toHaveAttribute('data-focus-stage', '1');
  await expectHeard(page, 'hello-uht', 'en');
  await expect(said(page), 'the words go with the recording').toHaveText(lineOf('hello-uht', 1), { timeout: 20_000 });

  // The next press leaves the hello for the stage itself. She goes from machine to machine, the camera with her.
  await press(page, 'next');
  for (const [index, { text, point }] of (TALKS['stage-1'] ?? []).entries()) {
    await expect(said(page), `sentence ${index + 1}`).toHaveText(text, { timeout: 30_000 });
    if (point) {
      await expect.poll(async () => (await guideIn3d(page))?.machineId, { message: `she goes to ${point}`, timeout: 20_000 }).toBe(point);
      await expect.poll(() => nameUnderButtons(page), { message: `the name of ${point} can be read` }).toBe(false);
    }
    expect((await guideIn3d(page))?.camera, 'the camera goes with her').toBe(true);
    expect(await drawCalls(page), 'draw calls beside her').toBeLessThanOrEqual(DRAW_CALL_CEILING);
  }
  // Then on to the next stage, without anybody pressing anything.
  await expect(step(page)).toHaveText(/^Stage 2/, { timeout: 40_000 });
  await expect(viewport(page)).toHaveAttribute('data-focus-stage', '2', { timeout: 40_000 });
  await press(page, 'stop');
  await expect(card(page)).toBeHidden();
  await expect(page.getByTestId('tour')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => (await guideIn3d(page))?.phase, { message: 'she walks off', timeout: 30_000 }).toBe('away');
  await expect(viewport(page), 'the stage stays in view').toHaveAttribute('data-focus-stage', '2', { timeout: 40_000 });
});

test('once she has shown a machine the picture goes near to it while she talks on, and comes back to her; all by day, though the page is dark', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  await page.addStyleTag({ content: '.lil-gui { display: none !important }' });
  const goingPicture = page.locator('.scene-fade');
  await expect(goingPicture).toHaveCount(0);
  expect(await viewLuminance(page), 'the plant in the dark theme').toBeLessThan(0.1);
  await page.getByTestId('tour').click();
  await railButton(page, 3).click();
  await expect(said(page)).toHaveText(lineOf('stage-3'), { timeout: 60_000 });
  expect(await guideIn3d(page)).toMatchObject({ stage: 3, camera: true, machineId: 'homogenizer', closeUp: null });
  await expect(page.locator('html'), 'the page keeps its theme').toHaveAttribute('data-theme', 'dark');
  expect(await viewLuminance(page), 'the hall by day').toBeGreaterThan(0.25);
  // The page's light letters would not show on the bright hall, so the buttons over it have a ground of their own.
  const grounds = await page.locator('.view-tools button:visible').evaluateAll((buttons) =>
    buttons.map((button) => {
      const context = document.createElement('canvas').getContext('2d');
      if (!context) throw new Error('no 2D context');
      context.fillStyle = getComputedStyle(button).backgroundColor;
      context.fillRect(0, 0, 1, 1);
      return context.getImageData(0, 0, 1, 1).data[3] / 255;
    }),
  );
  expect(grounds.length).toBeGreaterThan(0);
  expect(Math.min(...grounds), 'how solid they are').toBeGreaterThan(0.9);

  const near = (TALKS['stage-3'] ?? []).findIndex(({ close }) => close !== undefined);
  expect(near).toBeGreaterThan(0);
  await expect.poll(async () => (await guideIn3d(page))?.closeUp, { message: 'near to the homogenizer', timeout: 30_000 }).toBe('homogenizer');
  await expect(said(page)).toHaveText(lineOf('stage-3', near));
  await expect(goingPicture, 'the picture before it has faded').toBeHidden();
  await expect(page.locator('.equipment-label.is-meant'), 'its name is there').toContainText('Homogenizer');
  expect(await drawCalls(page), 'draw calls near to it').toBeLessThanOrEqual(DRAW_CALL_CEILING);
  await expect.poll(async () => (await guideIn3d(page))?.closeUp, { message: 'and back to her', timeout: 30_000 }).toBeNull();
  expect(await guideIn3d(page)).toMatchObject({ phase: 'there', stage: 3, camera: true });

  await press(page, 'stop');
  await expect.poll(() => viewLuminance(page), { message: 'the dark theme is back', timeout: 30_000 }).toBeLessThan(0.1);
});

test('whoever turns the view takes the camera from the guide, here Dara; “Back to Dara” gives it back', async ({ page }) => {
  test.setTimeout(240_000);
  await withGuide(page, 'dara');
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  await page.addStyleTag({ content: '.lil-gui { display: none !important }' });
  await page.getByTestId('tour').click();
  await expect.poll(async () => (await guideIn3d(page))?.camera, { message: 'the camera is his', timeout: 60_000 }).toBe(true);
  expect((await guideIn3d(page))?.who).toBe('dara');
  await expect(page.getByTestId('guide-follow')).toBeHidden();
  const box = await viewport(page).boundingBox();
  if (!box) throw new Error('no 3D view');
  await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.4);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.42, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByTestId('guide-follow')).toBeVisible();
  await expect(page.getByTestId('guide-follow')).toHaveText('Back to Dara');
  expect((await guideIn3d(page))?.camera, 'the viewer’s').toBe(false);
  await expect(card(page), 'he goes on').toBeVisible();
  await press(page, 'follow');
  await expect(page.getByTestId('guide-follow')).toBeHidden();
  await expect.poll(async () => (await guideIn3d(page))?.camera, { message: 'his again', timeout: 20_000 }).toBe(true);
  // The whole plant ends the tour, and the camera goes home.
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await expectOverview(page);
});

test('the card: next, back, pause and the voice, by button and by key, while the clock’s keys stay the plant’s', async ({ page }) => {
  await openFlat(page);
  await page.getByTestId('tour').click();
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await press(page, 'next'); // from the hello to the stage
  await expect(said(page)).toHaveText(lineOf('stage-1'));
  await press(page, 'next');
  await expect(step(page)).toHaveText(`Stage 2 · ${nameOf(2)}`);
  await expect(said(page)).toHaveText(lineOf('stage-2'));
  await expect(railButton(page, 2), 'the rail and the panel go with her').toHaveAttribute('aria-current', /.+/);
  await expect(page.getByTestId('panel-title')).toHaveText(nameOf(2));
  await page.keyboard.press('ArrowRight');
  await expect(step(page)).toHaveText(`Stage 3 · ${nameOf(3)}`);
  await page.keyboard.press('ArrowLeft'); // she has only begun: the stage before
  await expect(step(page)).toHaveText(`Stage 2 · ${nameOf(2)}`);
  await expect(said(page)).toHaveText(lineOf('stage-2', 1), { timeout: 20_000 });
  await press(page, 'back'); // well into it: this one again
  await expect(said(page)).toHaveText(lineOf('stage-2'));
  await expect(step(page)).toHaveText(`Stage 2 · ${nameOf(2)}`);
  await expectHeard(page, 'stage-2', 'en');

  await page.keyboard.press('p');
  const pause = page.getByTestId('guide-pause');
  await expect(pause).toHaveAccessibleName('Let Vina go on');
  const stoppedAt = await voice(page);
  expect(stoppedAt?.silent).toBe(true);
  await page.waitForTimeout(1_000);
  expect((await voice(page))?.atS, 'she waits').toBeCloseTo(stoppedAt?.atS ?? NaN, 2);
  await press(page, 'pause');
  await expect(pause).toHaveAccessibleName('Pause Vina');
  await expect.poll(async () => (await voice(page))?.atS, { message: 'she goes on where she stopped' }).toBeGreaterThan(stoppedAt?.atS ?? NaN);

  // Space and the digits are the plant's in the window, as ever.
  await page.keyboard.press('Space');
  await expect(page.getByTestId('pause')).toHaveAttribute('aria-pressed', 'true');
  await expect(pause, 'she talks on').toHaveAccessibleName('Pause Vina');
  await page.keyboard.press('Space');

  // Without the voice she goes on in the same time, in words; and so she does on the next visit.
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

test('the other language in mid-tour: the guide goes on with the same sentence, in that language, and the plant runs on', async ({ page }) => {
  await openFlat(page);
  await page.getByTestId('tour-yogurt').dispatchEvent('click');
  await press(page, 'next');
  await expect(said(page)).toHaveText(lineOf('stage-11', 1), { timeout: 20_000 });
  const timeS = await clockTimeS(page);
  await press(page, 'lang');
  await expect(page.locator('html')).toHaveAttribute('lang', 'km');
  await expect(said(page)).toHaveText(lineOf('stage-11', 1, 'km'));
  await expectHeard(page, 'stage-11', 'km');
  expect((await voice(page))?.atS, 'from this sentence on').toBeGreaterThan((RECORDINGS.vina.km['stage-11']?.startsS[1] ?? NaN) - 0.1);
  expect(await clockTimeS(page), 'the plant has run on').toBeGreaterThanOrEqual(timeS);
  await expect(page.getByTestId('tour-yogurt')).toHaveAttribute('aria-pressed', 'true');
  await expect(said(page)).toHaveText(lineOf('stage-11', 2, 'km'), { timeout: 20_000 });
  // Paused, she stays so in the other language too.
  await press(page, 'pause');
  await press(page, 'lang');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(said(page)).toHaveText(lineOf('stage-11', 2));
  await expect(page.getByTestId('guide-pause')).toHaveAccessibleName('Let Vina go on');
  await press(page, 'pause');
  await expectHeard(page, 'stage-11', 'en');
});

test('Dara, picked before, leads the tours of this visit too: his name, his own recordings, in both languages', async ({ page }) => {
  await withGuide(page, 'dara');
  await openFlat(page);
  await expect(page.getByTestId('tour')).toHaveAttribute('title', /^Dara shows you stages 1 to 10/);
  await page.getByTestId('tour-scm').dispatchEvent('click');
  await expect(card(page)).toHaveAccessibleName('Dara, your guide');
  await expect(said(page)).toHaveText(lineOf('hello-scm', 0, 'en', 'dara'));
  await expectHeard(page, 'hello-scm', 'en', 'dara');
  await press(page, 'lang');
  await expect(said(page)).toHaveText(lineOf('hello-scm', 0, 'km', 'dara'));
  await expect(card(page).locator('.guide-name')).toHaveText(inLang('Dara', 'km'));
  await expectHeard(page, 'hello-scm', 'km', 'dara');
});

test('captions only, and the guide called back: the choice holds for the next tour and the next visit, and the buttons say it', async ({ page }) => {
  await openFlat(page);
  const milk = page.getByTestId('tour');
  await expect(milk).toHaveAttribute('title', /^Vina shows you stages 1 to 10/);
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
  expect(await voice(page), 'and nobody speaks').toBeNull();
  await page.getByTestId('tour-stop').click();
  await page.reload();
  await waitForClock(page);
  await milk.click();
  await expect(caption).toBeVisible();
  await expect(card(page)).toBeHidden();
  await expect(page.getByTestId('tour-guide')).toHaveText('Call Vina');
  await page.getByTestId('tour-guide').click();
  await expect(caption).toBeHidden();
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await expect(milk).toHaveAttribute('title', /^Vina shows you stages 1 to 10/);
  await milk.click(); // the button that began the tour ends it
  await expect(card(page)).toBeHidden();
  await expect(milk).toHaveAttribute('aria-pressed', 'false');
});

test('the guide goes to the stage that is picked; another line’s stage, or the whole plant, ends the tour; the last stage ends with goodbye', async ({ page }) => {
  await openFlat(page);
  await page.getByTestId('tour').click();
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await railButton(page, 10).click();
  await expect(step(page)).toHaveText(`Stage 10 · ${nameOf(10)}`);
  await expect(said(page)).toHaveText(lineOf('stage-10'));
  await showOnRail(page, 12);
  await railButton(page, 12).click();
  await expect(card(page)).toBeHidden();
  await expect(page.getByTestId('panel-title')).toHaveText(nameOf(12));

  await page.getByTestId('tour-yogurt').click();
  await expect(said(page)).toHaveText(lineOf('hello-yogurt'));
  await expect(page.getByTestId('tour-yogurt')).toHaveAttribute('aria-pressed', 'true');
  await railButton(page, 16).click();
  await expect(said(page)).toHaveText(lineOf('stage-16'));
  await press(page, 'next'); // no stage is left: she goes on to her goodbye
  await expect(said(page)).toHaveText(lineOf('bye-yogurt'));
  await expect(page.locator('.guide-stops')).toHaveAttribute('aria-label', 'Stop 6 of 6');
  await expect(card(page), 'then the tour is over').toBeHidden({ timeout: 30_000 });
  await expect(page.getByTestId('start'), 'begun on the rail, it does not ask where to go next').toHaveCount(0);
  await expect(page.getByTestId('tour-yogurt')).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('panel-title'), 'and the whole plant is shown').toHaveText('Select a stage');

  await page.getByTestId('tour').click();
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
});

test('nothing of the guides is loaded before one is called, and then only the first words, in one voice and one language', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  const theirs = (): string[] => asked.filter((path) => /\/guide(\/|\.css|Voice|\.json)/.test(path));
  await openFlat(page);
  expect(theirs()).toEqual([]);
  await page.getByTestId('tour').click();
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await expect.poll(() => theirs().filter((path) => path.endsWith('.mp3'))).toEqual(['/audio/guide/vina/en/hello-uht.mp3', '/audio/guide/vina/en/stage-1.mp3']);
});

test('where the guides’ part cannot load, the tour shows its captions instead', async ({ page, pageProblems }) => {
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

test('where a recording cannot be had, the guide goes on in words', async ({ page, pageProblems }) => {
  await page.route(/\.mp3/, (route) => route.abort());
  await openFlat(page);
  await page.getByTestId('tour').click();
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await expect(said(page)).toHaveText(lineOf('hello-uht', 1), { timeout: 20_000 });
  await expect(said(page), 'on to the stage').toHaveText(lineOf('stage-1'), { timeout: 30_000 });
  expect(pageProblems.filter((problem) => !/\.mp3|goes on without a voice|ERR_FAILED/.test(problem))).toEqual([]);
  pageProblems.length = 0;
});

/** What may lie over the 3D view beside the guide's card. */
const VIEW_PARTS = '.view-tools > .btn, .view > .overlay';
for (const lang of ['en', 'km'] as const)
  test(`the guide’s card (${lang}) covers nothing and every sentence has its room on it, from a desk’s window to a phone’s`, async ({ page }) => {
    await openFlat(page, lang);
    await page.getByTestId('scenario-menu').click();
    await page.locator('#scenario-menu-list [data-scenario="uhtTempDrop"]').click(); // with the banner above it
    await page.getByTestId('tour').click();
    await expect(said(page)).toHaveText(lineOf('hello-uht', 0, lang));
    await press(page, 'pause');
    const sentences = Object.entries(TALKS).flatMap(([talk, lines]) => lines.map((_, index) => lineOf(talk, index, lang)));
    expect(sentences.length).toBeGreaterThan(90);
    const names = ALL_STAGES.map(({ name }) => inLang(name, lang)); // on the card while she comes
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

test('with motion reduced the guide stands there at once, and the camera neither glides nor sways', async ({ page }) => {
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
          const phase = (window as unknown as { __scene: { guide(): { phase: string } | null } }).__scene.guide()?.phase;
          if (phase && seen.at(-1) !== phase) seen.push(phase);
          if (phase === 'there') resolve(seen);
          else requestAnimationFrame(look);
        };
        look();
      }),
  );
  await page.getByTestId('tour').click();
  expect(await phases, 'she does not walk in').not.toContain('leaving');
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  expect((await guideIn3d(page))?.camera).toBe(true);
});

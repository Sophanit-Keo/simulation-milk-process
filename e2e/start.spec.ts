// The start screen (phase 36, D50) and the tour that fills the screen (D51), in the browser: the app asks for the language and
// then for the tour, a guide leads it like a film, and at its end the app asks where to go next. With the mouse, with the
// keyboard, with a finger, by an address, in both languages and at every size.
//
// Most of it needs no 3D view, so those tests open the page without WebGL, where the guide speaks at once. That the guide
// comes and stands in the picture is the last tests'; what the guides say and do on a tour is guide.spec.ts's.
import type { Page } from '@playwright/test';
import type { GuideId } from '../src/contracts';
import { GUIDE_NAME_KEY } from '../src/ui/guideChoice';
import { LANG_KEY } from '../src/ui/language';
import { expect, test } from './fixtures';
import { card, DRAW_CALL_CEILING, drawCalls, expectHeard, guideIn3d, inLang, lineOf, listenIn, press, said, step, voice } from './guideHelpers';
import { ALL_STAGES, covered, expectOverview, layoutFaults, NO_STAGE_TITLE, railButton, showOnRail, viewCanvas, waitForClock, waitForScene, without3d } from './helpers';

const app = (page: Page) => page.locator('#app');
const start = (page: Page) => page.getByTestId('start');
const title = (page: Page) => page.locator('#start-title');
const pause = (page: Page) => page.getByTestId('pause');
const kept = (page: Page, key: string) => page.evaluate((name) => localStorage.getItem(name), key);

/** Opens the page without the 3D view, as whoever follows a link to it does. */
async function open(page: Page, query = ''): Promise<void> {
  await without3d(page);
  await listenIn(page);
  await page.goto(`/${query}`);
  await expect(start(page)).toBeVisible();
}
/** Opens the page in English and stands before the second question. */
async function openTours(page: Page): Promise<void> {
  await open(page);
  await page.getByTestId('start-lang-en').click();
  await expect(start(page)).toHaveAttribute('data-step', 'tour');
}
/** The tour has the screen: the browser's whole screen, and on it the plant with this guide's card alone. */
async function expectFilm(page: Page, guide: GuideId): Promise<void> {
  await expect(start(page)).toHaveCount(0);
  await expect(app(page)).toHaveAttribute('data-full', 'true');
  await expect(app(page)).toHaveAttribute('data-guided', guide);
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === document.documentElement), { message: 'the browser’s full screen' }).toBe(true);
  await expect(card(page)).toBeVisible();
  for (const part of ['#bar', '#rail', '#panel', '#log', '#kpis']) await expect(page.locator(part), `${part} is away`).toBeHidden();
  await expect(page.locator('.view-tools > .btn:visible')).toHaveCount(1); // the way back
}
/** The page is as it opens without a tour: the window, with everything in it. */
async function expectWindow(page: Page): Promise<void> {
  await expect(start(page)).toHaveCount(0);
  await expect(app(page)).not.toHaveAttribute('data-full');
  await expect.poll(() => page.evaluate(() => document.fullscreenElement)).toBeNull();
  for (const part of ['#bar', '#rail', '#kpis']) await expect(page.locator(part)).toBeVisible();
}

test('the app asks for the language and then for the tour, and Vina leads it over the whole screen', async ({ page }) => {
  await open(page);
  await expect(start(page)).toHaveAttribute('data-step', 'language');
  await expect(title(page).locator('[lang="km"]'), 'in both languages at once').toHaveText('សូមជ្រើសរើសភាសា');
  await expect(title(page).locator('[lang="en"]')).toHaveText('Choose your language');
  await expect(page.getByTestId('start-lang-km')).toHaveText('ខ្មែរ');
  await page.getByTestId('start-lang-en').click();

  await expect(start(page)).toHaveAttribute('data-step', 'tour');
  await expect(start(page)).toHaveAccessibleName('Choose your tour');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByTestId('start-guide-vina'), 'she comes first').toBeChecked();
  await expect(page.getByTestId('start-line-uht')).toBeChecked();
  expect(await start(page).locator('.start-pick').allInnerTexts().then((texts) => texts.map((text) => text.replace(/\s+/g, ' ').trim()))).toEqual([
    'Vina',
    'Dara',
    'UHT milk Stages 1 to 10 about 4–5 min',
    'Yogurt Stages 11 to 16 about 3 min',
    'Condensed milk Stages 17 to 22 about 3 min',
  ]);
  expect(await start(page).locator('img').evaluateAll((images) => images.map((image) => (image as HTMLImageElement).naturalWidth)), 'their pictures').toEqual([288, 288]);

  await page.getByTestId('start-go').click();
  await expectFilm(page, 'vina');
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await expectHeard(page, 'hello-uht', 'en');
  await expect(page.getByTestId('full-view')).toHaveText('Leave full view');
  expect(await kept(page, LANG_KEY), 'the language is kept').toBe('en');
});

test('in Khmer, with Dara, through the condensed milk line; the next visit asks again, and has him picked already', async ({ page }) => {
  await open(page);
  await page.getByTestId('start-lang-km').click();
  await expect(start(page)).toHaveAttribute('data-step', 'tour');
  await expect(page.locator('html')).toHaveAttribute('lang', 'km');
  await expect(title(page)).toHaveText(inLang('Choose your tour', 'km'));
  await page.getByTestId('start-guide-dara').check();
  await page.getByTestId('start-line-scm').check();
  await page.getByTestId('start-go').click();
  await expectFilm(page, 'dara');
  await expect(said(page)).toHaveText(lineOf('hello-scm', 0, 'km', 'dara'));
  await expectHeard(page, 'hello-scm', 'km', 'dara');

  await page.goto('/');
  await expect(start(page)).toHaveAttribute('data-step', 'language');
  await page.getByTestId('start-lang-en').click();
  await expect(page.getByTestId('start-guide-dara')).toBeChecked();
  await expect(page.getByTestId('start-line-uht')).toBeChecked();
});

test('by the keyboard alone, while the plant’s own keys are off', async ({ page }) => {
  /** They would pause the plant, run it at ×1,000 and fill the window with it. */
  const plantKeysRest = async (): Promise<void> => {
    for (const key of ['Space', '4', 'f']) await page.keyboard.press(key);
    await expect(pause(page)).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByTestId('speed-10')).toHaveAttribute('aria-pressed', 'true');
    await expect(app(page)).not.toHaveAttribute('data-full');
  };
  await open(page);
  await waitForClock(page);
  await expect(title(page), 'a screen reader begins at the question').toBeFocused();
  await plantKeysRest();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('start-lang-km')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('start-lang-en')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(start(page)).toHaveAttribute('data-step', 'tour');
  await expect(title(page)).toBeFocused();
  await plantKeysRest();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('start-lang')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('start-guide-vina')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('start-guide-dara')).toBeChecked();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('start-line-uht')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByTestId('start-line-yogurt')).toBeChecked();
  await plantKeysRest();
  await page.keyboard.press('Enter');
  await expectFilm(page, 'dara');
  await expect(said(page)).toHaveText(lineOf('hello-yogurt', 0, 'en', 'dara'));
});

test.describe('with a finger', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('on a phone: the questions, the tour over the whole screen, its card, and the way out', async ({ page }) => {
    await open(page);
    await page.getByTestId('start-lang-km').tap();
    await expect(start(page)).toHaveAttribute('data-step', 'tour');
    // The whole of a picture or a line can be touched, not the name on it alone.
    for (const id of ['start-guide-dara', 'start-line-yogurt']) {
      await start(page).locator('.start-pick').filter({ has: page.getByTestId(id) }).tap({ position: { x: 14, y: 14 } });
      await expect(page.getByTestId(id)).toBeChecked();
    }
    await page.getByTestId('start-go').tap();
    await expectFilm(page, 'dara');
    await expect(said(page)).toHaveText(lineOf('hello-yogurt', 0, 'km', 'dara'));
    await expectHeard(page, 'hello-yogurt', 'km', 'dara');
    await page.getByTestId('guide-pause').tap();
    await expect.poll(async () => (await voice(page))?.silent).toBe(true);
    await page.getByTestId('guide-next').tap();
    await expect(said(page), 'from the hello to the first stage').toHaveText(lineOf('stage-11', 0, 'km'));
    await page.getByTestId('full-view').tap();
    await expect(app(page)).not.toHaveAttribute('data-full');
    await expect(card(page), 'the tour goes on in the window').toBeVisible();
    await page.getByTestId('guide-stop').tap();
    await expect(card(page)).toBeHidden();
    expect(await page.evaluate(() => [visualViewport?.scale, document.documentElement.scrollWidth - innerWidth]), 'nothing is zoomed, nor wider than the phone').toEqual([1, 0]);
  });
});

test('“Look around alone”, or Escape at either question, goes to the plant, and nothing of the guides is loaded', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  await openTours(page);
  await page.getByTestId('start-alone').click();
  await expectWindow(page);
  await page.keyboard.press('Space');
  await expect(pause(page), 'the plant has its keys again').toHaveAttribute('aria-pressed', 'true');
  for (const answers of [[], ['start-lang-en']]) {
    await page.reload();
    await expect(title(page)).toBeFocused();
    for (const answer of answers) await page.getByTestId(answer).click();
    await expect(start(page)).toHaveAttribute('data-step', answers.length === 0 ? 'language' : 'tour');
    await page.keyboard.press('Escape');
    await expectWindow(page);
  }
  await waitForClock(page);
  await expect(page.getByTestId('panel-title')).toHaveText(NO_STAGE_TITLE);
  expect(asked.filter((path) => /\/audio\/|\/guide\/guide(Tour|Mode)|guide\.json|guideVoice/.test(path))).toEqual([]);
});

test('an address can answer: ?lang the first question, ?plant both of them; ?debug and ?mock go to the plant too', async ({ page }) => {
  await open(page, '?lang=km');
  await expect(start(page)).toHaveAttribute('data-step', 'tour');
  await expect(title(page)).toHaveText(inLang('Choose your tour', 'km'));
  expect(await kept(page, LANG_KEY), 'an address is not a choice').toBeNull();
  await page.goto('/?lang=en');
  await expect(title(page)).toHaveText('Choose your tour');
  for (const query of ['?plant', '?plant&lang=km', '?debug', '?mock']) {
    await page.goto(`/${query}`);
    await waitForClock(page);
    await expect(start(page), query).toHaveCount(0);
  }
});

test('its button changes the language, and what is picked stays so', async ({ page }) => {
  await openTours(page);
  await waitForClock(page);
  await page.getByTestId('start-guide-dara').check();
  await page.getByTestId('start-line-yogurt').check();
  const toggle = page.getByTestId('start-lang');
  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'km');
  await expect(title(page)).toHaveText(inLang('Choose your tour', 'km'));
  await expect(title(page), 'a reader begins again').toBeFocused();
  await expect(page.getByTestId('start-guide-dara')).toBeChecked();
  await expect(page.getByTestId('start-line-yogurt')).toBeChecked();
  await expect(toggle).toHaveText('English');
  await toggle.focus();
  await page.keyboard.press('Enter');
  await expect(title(page)).toHaveText('Choose your tour');
  await expect(toggle, 'by the keyboard, the button keeps its place').toBeFocused();
  await page.getByTestId('start-go').click();
  await expectFilm(page, 'dara');
  await expect(said(page)).toHaveText(lineOf('hello-yogurt', 0, 'en', 'dara'));
});

test('like a film: Space pauses it, its language can be changed; Escape goes back to the window, where it goes on, and once more ends it', async ({ page }) => {
  await openTours(page);
  await page.getByTestId('start-line-yogurt').check();
  await page.getByTestId('start-go').click();
  await expectFilm(page, 'vina');
  await press(page, 'next');
  await expect(said(page)).toHaveText(lineOf('stage-11'));
  await page.keyboard.press('Space');
  await expect(page.getByTestId('guide-pause')).toHaveAccessibleName('Let Vina go on');
  expect((await voice(page))?.silent).toBe(true);
  await page.keyboard.press('4');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('guide-pause')).toHaveAccessibleName('Pause Vina');
  await expectHeard(page, 'stage-11', 'en');
  await expect(pause(page), 'the plant has run on').toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByTestId('speed-10')).toHaveAttribute('aria-pressed', 'true');

  await expect(said(page)).toHaveText(lineOf('stage-11', 1), { timeout: 20_000 });
  await press(page, 'lang');
  await expect(said(page), 'the same sentence').toHaveText(lineOf('stage-11', 1, 'km'));
  await expectFilm(page, 'vina');
  await expectHeard(page, 'stage-11', 'km');

  await page.keyboard.press('Escape');
  await expectWindow(page);
  await expect(card(page), 'she goes on').toBeVisible();
  await expect(app(page)).toHaveAttribute('data-guided', 'vina');
  await expect(step(page)).toHaveText(`${inLang('Stage {0}', 'km').replace('{0}', '11')} · ${inLang(ALL_STAGES[10].name, 'km')}`);
  await expect(page.locator('#panel')).toBeVisible();
  await page.keyboard.press('Space');
  await expect(pause(page), 'in the window Space is the plant’s').toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await expect(app(page)).not.toHaveAttribute('data-guided');
  await expectWindow(page);
});

test('at its end the app asks where to go next, with the next line picked; “Look around alone” then leaves the full screen', async ({ page }) => {
  await openTours(page);
  await page.getByTestId('start-line-yogurt').check();
  await page.getByTestId('start-go').click();
  await expectFilm(page, 'vina');
  /** From the hello to the last stage, and past what is said there and the goodbye. */
  const skipToEnd = async (stages: number[], goodbye: string): Promise<void> => {
    await press(page, 'next');
    for (const stage of stages.slice(1)) {
      await press(page, 'next');
      await expect(said(page)).toHaveText(lineOf(`stage-${stage}`));
    }
    await press(page, 'next');
    await expect(said(page)).toHaveText(lineOf(goodbye));
    await press(page, 'next');
  };
  await skipToEnd([11, 12, 13, 14, 15, 16], 'bye-yogurt');
  await expect(start(page)).toHaveAccessibleName('Where to next?');
  await expect(page.getByTestId('start-line-scm')).toBeChecked();
  await expect(page.getByTestId('start-guide-vina')).toBeChecked();
  await expect(card(page)).toBeHidden();
  expect(await voice(page), 'nobody speaks').toBeNull();
  await expect(app(page), 'the screen stays full').toHaveAttribute('data-full', 'true');
  await expect(page.locator('#panel'), 'the whole plant is behind it').toBeHidden();

  await page.getByTestId('start-go').click();
  await expectFilm(page, 'vina');
  await expect(said(page)).toHaveText(lineOf('hello-scm'));
  await skipToEnd([17, 18, 19, 20, 21, 22], 'bye-scm');
  await expect(page.getByTestId('start-line-uht'), 'after the last line the first one again').toBeChecked();
  await page.getByTestId('start-alone').click();
  await expectWindow(page);
  await expect(page.getByTestId('panel-title')).toHaveText(NO_STAGE_TITLE);
});

test('stopped, or gone on with in the window, a tour ends in the window and asks for no other', async ({ page }) => {
  await openTours(page);
  await page.getByTestId('start-go').click();
  await expectFilm(page, 'vina');
  await press(page, 'next');
  await press(page, 'next');
  await expect(said(page)).toHaveText(lineOf('stage-2'));
  await press(page, 'stop');
  await expectWindow(page);
  await expect(page.getByTestId('panel-title'), 'at the stage where it was stopped').toHaveText(ALL_STAGES[1].name);

  // Again, from the button over the 3D view; then back to the window in mid-tour, and to its end there.
  await showOnRail(page, 16);
  await railButton(page, 16).click();
  await page.getByTestId('guided-tour').click();
  await expect(start(page)).toHaveAccessibleName('Choose your tour');
  await expect(page.getByTestId('start-line-yogurt'), 'the open stage’s line is picked').toBeChecked();
  await page.getByTestId('start-go').click();
  await expectFilm(page, 'vina');
  await page.getByTestId('full-view').click();
  await expectWindow(page);
  await railButton(page, 16).click();
  await expect(said(page)).toHaveText(lineOf('stage-16'));
  await press(page, 'next');
  await expect(said(page)).toHaveText(lineOf('bye-yogurt'));
  await press(page, 'next');
  await expect(card(page)).toBeHidden();
  await expectWindow(page);
  await expect(page.getByTestId('panel-title')).toHaveText(NO_STAGE_TITLE);
});

test('“Guided tour” asks for the line that is open; closed again, it leaves the plant as it was', async ({ page }) => {
  await open(page, '?lang=en');
  await page.getByTestId('start-alone').click();
  await waitForClock(page);
  await showOnRail(page, 18);
  await railButton(page, 18).click();
  await page.getByTestId('guided-tour').click();
  await expect(page.getByTestId('start-line-scm')).toBeChecked();
  await page.keyboard.press('Escape');
  await expectWindow(page);
  await expect(page.getByTestId('panel-title')).toHaveText(ALL_STAGES[17].name);
  await page.keyboard.press('Space');
  await expect(pause(page), 'the button does not take the plant’s keys').toHaveAttribute('aria-pressed', 'true');
  await expect(start(page)).toHaveCount(0);
});

test('captions only: they go on over the whole screen, and stopped they leave it', async ({ page }) => {
  await openTours(page);
  await page.getByTestId('start-go').click();
  await expectFilm(page, 'vina');
  await press(page, 'captions');
  await expect(card(page)).toBeHidden();
  await expect(page.getByTestId('tour-caption')).toBeVisible();
  await expect(app(page)).toHaveAttribute('data-full', 'true');
  await expect(app(page), 'nobody leads it').not.toHaveAttribute('data-guided');
  await page.getByTestId('tour-stop').click();
  await expectWindow(page);
  // Whoever starts a tour here asks for a guide, whatever was chosen before.
  await page.getByTestId('guided-tour').click();
  await page.getByTestId('start-go').click();
  await expectFilm(page, 'vina');
});

test('who presses “Start” before the plant stands has the tour all the same, without the screen and the sound if the browser refuses them', async ({ page, pageProblems }) => {
  // Quicker than any hand: each button is pressed as soon as it is there, by a script, which the browser does not take for a person.
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { early: string[] }).early = seen;
    new MutationObserver(() => {
      for (const id of ['start-lang-en', 'start-go']) {
        const button = document.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`);
        if (!button || seen.some((each) => each.startsWith(id))) continue;
        seen.push(`${id} ${document.querySelector('[data-time-s]') ? 'late' : 'early'}`);
        button.click();
      }
    }).observe(document, { childList: true, subtree: true });
  });
  await without3d(page);
  await page.goto('/');
  await expect(app(page)).toHaveAttribute('data-guided', 'vina');
  await expect(app(page)).toHaveAttribute('data-full', 'true');
  expect(await page.evaluate(() => (window as unknown as { early: string[] }).early)).toEqual(['start-lang-en early', 'start-go early']);
  await waitForClock(page);
  await expect(said(page)).toHaveText(lineOf('hello-uht'));
  await expect(said(page), 'she goes on in words').toHaveText(lineOf('hello-uht', 1), { timeout: 20_000 });
  expect(pageProblems.filter((problem) => !/requestFullscreen.*user gesture/.test(problem)), 'the browser says why').toEqual([]);
  pageProblems.length = 0;
});

test('if the plant fails to start, the error is not hidden behind the question', async ({ page, pageProblems }) => {
  await page.addInitScript(() => {
    WebGL2RenderingContext.prototype.drawElements = () => {
      throw new Error('test: drawing failed');
    };
  });
  await page.goto('/');
  await expect(page.getByTestId('app-stopped')).toBeVisible();
  await expect(start(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Reload' })).toBeFocused();
  expect([...new Set(pageProblems)], 'for the first frame, and for each change of the view’s size').toEqual(['uncaught: test: drawing failed']);
  pageProblems.length = 0;
});

for (const lang of ['en', 'km'] as const)
  test(`at every size (${lang}) both questions can be read and answered, and nothing covers anything on the full screen`, async ({ page }) => {
    await open(page);
    const SIZES = [[1440, 900], [1280, 720], [1024, 768], [844, 390], [768, 1024], [667, 375], [390, 844], [360, 640]] as const;
    /** What cannot be read, or is out of the dialog; `buttons` are in sight without scrolling. */
    const readable = async (what: string, buttons: string[]): Promise<void> => {
      for (const [width, height] of SIZES) {
        await page.setViewportSize({ width, height });
        const size = `${what}, ${width} × ${height}`;
        expect(await layoutFaults(page, '.start'), size).toEqual([]);
        const box = await start(page).boundingBox();
        if (!box) throw new Error('no start screen');
        expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height, `${size}: it is on the screen`).toBe(true);
        expect(await start(page).evaluate((node) => node.scrollWidth <= node.clientWidth), `${size}: nothing to scroll sideways`).toBe(true);
        for (const id of buttons) {
          await expect(page.getByTestId(id), `${size}: ${id}`).toBeInViewport({ ratio: 1 });
          const high = (await page.getByTestId(id).boundingBox())?.height ?? 0;
          expect(high, `${size}: ${id} is large enough for a finger`).toBeGreaterThanOrEqual(40);
        }
      }
    };
    await readable('the language', ['start-lang-km', 'start-lang-en']);
    await page.getByTestId(`start-lang-${lang}`).click();
    await expect(start(page)).toHaveAttribute('data-step', 'tour');
    await readable('the tour', ['start-go', 'start-alone']);

    await page.getByTestId('start-go').click();
    await expect(said(page)).toHaveText(lineOf('hello-uht', 0, lang));
    await press(page, 'pause');
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => covered(page, '.view-tools > .btn, .view > .overlay'), { message: `the tour, ${width} × ${height}` }).toEqual([]);
      expect(await layoutFaults(page, '.overlay-guide'), `the words, ${width} × ${height}`).toEqual([]);
      await expect(page.getByTestId('full-view')).toBeInViewport({ ratio: 1 });
    }
  });

test('in the 3D view: “Guided tour” over the plant, and Vina walks into the full screen and shows the machines', async ({ page }) => {
  test.setTimeout(240_000);
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  await page.addStyleTag({ content: '.lil-gui { display: none !important }' });
  await page.getByTestId('guided-tour').click();
  await expect(start(page)).toBeVisible();
  expect(await guideIn3d(page), 'nobody is there yet').toBeNull();
  await page.getByTestId('start-go').click();
  await expectFilm(page, 'vina');
  // She says hello as soon as she stands there; where the pictures come slowly, as here, she does while she still walks in.
  await expect(said(page)).toHaveText(lineOf('hello-uht'), { timeout: 60_000 });
  expect(await guideIn3d(page)).toMatchObject({ who: 'vina', stage: 1, camera: true });
  await expect.poll(async () => (await guideIn3d(page))?.phase, { message: 'she walks in', timeout: 60_000 }).toBe('there');
  expect(await drawCalls(page), 'draw calls beside her').toBeLessThanOrEqual(DRAW_CALL_CEILING);
  // The view fills the page, and the camera keeps her clear of the words.
  expect(await viewCanvas(page).evaluate((canvas) => [canvas.clientWidth - innerWidth, canvas.clientHeight - innerHeight])).toEqual([0, 0]);
  await press(page, 'stop');
  await expectWindow(page);
  await expect.poll(async () => (await guideIn3d(page))?.phase, { message: 'she walks off', timeout: 30_000 }).toBe('away');
});

test('from Vina’s tour to Dara’s: the other guide comes in her place, and Escape twice shows the whole plant again', async ({ page }) => {
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: 'reduce' }); // they stand there at once
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  await page.addStyleTag({ content: '.lil-gui { display: none !important }' });
  await page.getByTestId('tour').click();
  await expect.poll(async () => (await guideIn3d(page))?.phase, { timeout: 60_000 }).toBe('there');
  expect((await guideIn3d(page))?.who).toBe('vina');
  await press(page, 'stop');
  await page.getByTestId('guided-tour').click();
  await page.getByTestId('start-guide-dara').check();
  await page.getByTestId('start-go').click();
  await expectFilm(page, 'dara');
  await expect.poll(() => guideIn3d(page).then((guide) => [guide?.who, guide?.phase]), { timeout: 60_000 }).toEqual(['dara', 'there']);
  await expect(said(page)).toHaveText(lineOf('hello-uht', 0, 'en', 'dara'));
  expect(await drawCalls(page)).toBeLessThanOrEqual(DRAW_CALL_CEILING);
  await page.keyboard.press('Escape');
  await expectWindow(page);
  await page.keyboard.press('Escape');
  await expect(card(page)).toBeHidden();
  await expectOverview(page);
  expect(await kept(page, GUIDE_NAME_KEY), 'he is the one who comes from now on').toBe('dara');
});

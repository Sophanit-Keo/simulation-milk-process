// The Khmer version (phase 34, D42–D44) in the browser: the button turns the page to Khmer and back while the plant runs
// on; no English is left on any part of the screen but the technical words (plan/khmer-glossary.md); no letter is cut and
// no line stands in the next one on a laptop, a tablet and a phone; the walk and the Factory board speak Khmer too. What
// each text says is the unit tests' (tests/i18n/): that every English text has its Khmer, with the same places, the same
// numbers and the same technical words.
//
// Most of it is about the screen round the 3D view, so those tests open the page without WebGL, where it comes at once.
import type { Page } from '@playwright/test';
import { LANG_KEY } from '../src/ui/language';
import { englishIn, hasKhmer, numbersIn, touches } from '../tests/i18n/khmer';
import { expect, test } from './fixtures';
import { afterHudUpdates, ALL_STAGES, clockTimeS, layoutFaults, press, railButton, waitForClock, waitForScene, without3d } from './helpers';
import { drawOf, EMAIL, lineRow, signIn, test as factoryTest, UHT_CARDS, uhtCards } from './letReportFake';

const html = (page: Page) => page.locator('html');
const toggle = (page: Page) => page.getByTestId('lang-toggle');

/**
 * Every text under `root` that a viewer reads or a screen reader says, in the page's order, shown or not. Left out: what
 * says that it is in English (`lang="en"`), and About's text, which gives the names of its English sources
 * (tests/i18n/khmer.test.ts reads it beside the English).
 */
async function textsIn(page: Page, root = 'body'): Promise<string[]> {
  return page.evaluate((selector) => {
    const out: string[] = [];
    const skip = 'script, style, noscript, body [lang="en"], .lil-gui, .about-body';
    for (const top of document.querySelectorAll(selector)) {
      const nodes = document.createTreeWalker(top, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      for (let node: Node | null = top; node; node = nodes.nextNode()) {
        const element = node instanceof Element ? node : node.parentElement;
        if (element?.closest(skip)) continue;
        if (node instanceof Element) {
          for (const name of ['title', 'aria-label', 'aria-valuetext', 'placeholder', 'alt']) out.push(node.getAttribute(name) ?? '');
        } else out.push(node.textContent ?? '');
      }
    }
    return out.map((text) => text.replace(/\s+/g, ' ').trim()).filter((text) => text !== '');
  }, root);
}

/** An English word left in a text that is not a technical one, or one without a space between it and the Khmer. */
const hasEnglish = (text: string): boolean => englishIn(text).length > 0 || touches(text);
/** The texts under `root` with English left in them. */
const leftInEnglish = async (page: Page, root = 'body'): Promise<string[]> => (await textsIn(page, root)).filter(hasEnglish);

/** Unfolds the panel's process flow and machine notes. */
const unfold = (page: Page): Promise<void> => page.evaluate(() => document.querySelectorAll<HTMLDetailsElement>('#panel details').forEach((details) => (details.open = true)));

/** Goes through the screen in Khmer, part by part, and calls `look` at each. */
async function everyPart(page: Page, look: (part: string) => Promise<void>): Promise<void> {
  await look('the page as it opens');
  for (const { id } of ALL_STAGES) {
    await press(page, `rail-stage-${id}`);
    await unfold(page);
    await look(`stage ${id}`);
  }
  await press(page, 'rail-stage-9');
  await page.locator('[data-testid="batch-list"] .batch-row').first().dispatchEvent('click');
  await expect(page.getByTestId('batch-detail')).toBeVisible();
  await look('a batch');
  await press(page, 'about');
  await look('About');
  await press(page, 'about-close');
  await press(page, 'guided-tour');
  await look('the choice of a tour');
  await press(page, 'start-alone');
  for (const line of ['', '-yogurt', '-scm']) {
    await press(page, `tour${line}`);
    await expect(page.getByTestId('guide-said')).not.toHaveClass(/guide-title/); // she speaks
    await look(`tour${line} with Vina`);
    await press(page, 'guide-captions');
    await look(`tour${line} with captions`);
    await press(page, `tour-guide${line}`);
    await press(page, 'guide-stop');
  }
  await press(page, 'scenario-menu');
  await look('the scenarios');
  await page.locator('#scenario-menu-list [data-scenario="uhtTempDrop"]').click();
  await page.keyboard.press('4'); // ×1,000: the plant diverts and cleans within seconds
  await expect(page.locator('#log .log-entry')).not.toHaveCount(3);
  await expect.poll(() => page.getByTestId('scenario-banner').locator('.sc-last').textContent()).toMatch(/\d/);
  await look('a running scenario');
  await press(page, 'scenario-log-open');
  await look('the scenario log');
  await press(page, 'scenario-log-close');
}

test('the button turns the screen to Khmer and back, and the plant stands as it was', async ({ page }) => {
  await without3d(page);
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  const askedForKhmer = (): string[] => asked.filter((path) => path.includes('/i18n/km/'));
  await page.goto('/?plant');
  await waitForClock(page);
  await expect(html(page)).toHaveAttribute('lang', 'en');
  await expect(toggle(page), 'the button names the other language, in that language').toHaveText('ខ្មែរ');
  await expect(toggle(page)).toHaveAttribute('lang', 'km');

  // A plant at work: a set point of the viewer's own, a fault, a batch picked, some time gone by; then it is paused.
  await railButton(page, 4).click();
  const slider = page.getByTestId('setpoint-uhtSetpointC');
  await slider.press('ArrowLeft');
  const setpoint = await slider.inputValue();
  expect(setpoint).not.toBe('140');
  await page.getByTestId('scenario-menu').click();
  await page.locator('#scenario-menu-list [data-scenario="fillerBreakdown"]').click();
  await press(page, 'rail-stage-9');
  await page.locator('[data-testid="batch-list"] .batch-row').nth(1).click();
  await page.keyboard.press('4');
  const openedS = await clockTimeS(page);
  await expect.poll(() => clockTimeS(page), { message: 'a quarter of an hour goes by' }).toBeGreaterThan(openedS + 900);
  await page.keyboard.press('Space');
  await expect(page.getByTestId('pause')).toHaveAttribute('aria-pressed', 'true');
  await afterHudUpdates(page);

  const parts = ['#bar', '#rail', '#panel', '#log', '#kpis', '[data-testid="scenario-banner"]'];
  const state = async () => ({
    ...(await page.evaluate(() => {
      const read = (selector: string, name: string): string | null => document.querySelector(selector)?.getAttribute(name) ?? null;
      return {
        timeS: read('[data-testid="sim-clock"]', 'data-time-s'),
        paused: read('[data-testid="pause"]', 'aria-pressed'),
        stage: read('#rail [aria-current]', 'data-stage'),
        batch: read('.batch-row[aria-pressed="true"]', 'data-batch-id'),
        entries: document.querySelectorAll('#log .log-entry').length,
      };
    })),
    numbers: Object.fromEntries(await Promise.all(parts.map(async (part) => [part, numbersIn((await textsIn(page, part)).join(' | '))]))) as Record<string, string[]>,
  });
  const english = await textsIn(page, '#app');
  const before = await state();
  expect(before).toMatchObject({ paused: 'true', stage: '9' });
  expect(before.batch, 'the batch that was picked').toMatch(/^\d+$/);
  expect(before.numbers['#kpis'].length, 'the KPI strip shows its numbers').toBeGreaterThan(10);
  expect(askedForKhmer(), 'an English page asks for no Khmer texts').toEqual([]);

  await toggle(page).click();
  await expect(html(page)).toHaveAttribute('lang', 'km');
  await expect(toggle(page)).toHaveText('English');
  await expect(page).toHaveTitle('Simulation រោងចក្រទឹកដោះគោ UHT');
  await afterHudUpdates(page);
  expect(askedForKhmer().length, 'now it has').toBeGreaterThan(0);
  expect(await state(), 'the same plant, the same choice, the same numbers').toEqual(before);
  expect(await leftInEnglish(page), 'English left on the screen').toEqual([]);
  await press(page, 'rail-stage-4');
  await expect(slider, 'the set point stays').toHaveValue(setpoint);

  // And back, with the keyboard, which keeps its place.
  await press(page, 'rail-stage-9');
  await page.locator(`.batch-row[data-batch-id="${before.batch}"]`).click();
  await page.keyboard.press('Tab');
  await toggle(page).focus();
  await page.keyboard.press('Enter');
  await expect(html(page)).toHaveAttribute('lang', 'en');
  await expect(toggle(page)).toBeFocused();
  await afterHudUpdates(page);
  expect(await textsIn(page, '#app'), 'every English text is back').toEqual(english);

  // A banner that was put away stays away.
  const banner = page.getByTestId('scenario-banner');
  await expect(banner).toBeVisible();
  await banner.getByRole('button', { name: 'Hide the scenario banner' }).click();
  await expect(banner).toBeHidden();

  // The choice holds for the next visit, on both pages.
  await toggle(page).click();
  await expect(html(page)).toHaveAttribute('lang', 'km');
  await afterHudUpdates(page);
  await expect(banner).toBeHidden();
  expect(await page.evaluate((key) => localStorage.getItem(key), LANG_KEY)).toBe('km');
  await page.reload();
  await waitForClock(page);
  await expect(html(page)).toHaveAttribute('lang', 'km');
  await expect(toggle(page)).toHaveText('English');
  await page.goto('/factory.html');
  await expect(page.getByTestId('factory-signin').getByRole('heading')).toHaveText('ចូលគណនី');
});

test('a link in Khmer leads on in Khmer: from the plant to the Factory board and back', async ({ page }) => {
  await without3d(page);
  await page.goto('/?plant&lang=km');
  await waitForClock(page);
  await page.getByTestId('factory-link').click();
  await expect(page.getByTestId('factory-signin').getByRole('heading')).toHaveText('ចូលគណនី');
  await page.getByTestId('plant-link').click();
  await waitForClock(page);
  await expect(page.getByTestId('factory-link')).toHaveText('រោងចក្រ');
  expect(await page.evaluate((key) => localStorage.getItem(key), LANG_KEY), 'the link says so, not a choice made here').toBeNull();
  await toggle(page).click();
  await expect(html(page)).toHaveAttribute('lang', 'en');
  await page.getByTestId('factory-link').click();
  await expect(page.getByTestId('factory-signin').getByRole('heading'), 'and in English after the button').toHaveText('Sign in');
});

test('no English is left in Khmer but the technical words: every stage, batch, dialog, tour and scenario', async ({ page }) => {
  await without3d(page);
  await page.goto('/?plant&lang=km');
  await waitForClock(page);
  await expect(page.getByTestId('panel-title')).toHaveText('ជ្រើសដំណាក់មួយ');
  const left: string[] = [];
  let read = 0;
  await everyPart(page, async (part) => {
    const texts = await textsIn(page);
    read += texts.length;
    expect(texts.filter(hasKhmer).length, `${part}: the page is in Khmer`).toBeGreaterThan(60);
    left.push(...texts.filter(hasEnglish).map((text) => `${part}: ${text}`));
  });
  expect([...new Set(left)]).toEqual([]);
  expect(read, 'texts read').toBeGreaterThan(5_000);
  const about = await page.locator('.about-body').locator('h2, h3, p').allTextContents();
  expect(about.length, "About's headings and paragraphs").toBeGreaterThan(40);
  expect(about.filter((text) => !hasKhmer(text))).toEqual([]);
  expect(await page.evaluate((key) => localStorage.getItem(key), LANG_KEY), 'the address is not a choice').toBeNull();
});

for (const [width, height] of [[1440, 900], [1280, 720], [1024, 768], [390, 844]] as const)
  test(`at ${width} × ${height} every Khmer letter can be read: none cut, no line in the next, nothing off the screen`, async ({ page }) => {
    await without3d(page);
    await page.setViewportSize({ width, height });
    await page.goto('/?plant&lang=km');
    await waitForClock(page);
    const faults: string[] = [];
    await everyPart(page, async (part) => {
      faults.push(...(await layoutFaults(page)).map((fault) => `${part}: ${fault}`));
    });
    expect(faults).toEqual([]);
    // The top bar takes one row from 1280 px on, as in English.
    if (width >= 1280) expect((await page.locator('#bar').boundingBox())?.height).toBeLessThan(70);
  });

for (const lang of ['en', 'km'])
  test(`the top bar (${lang}) at any width: the scenario menu opens on the screen, and the title's four buttons keep together`, async ({ page }) => {
    await without3d(page);
    await page.goto(`/?plant&lang=${lang}`);
    await waitForClock(page);
    for (const width of [1440, 1200, 1101, 900, 430, 412, 390, 375, 360]) {
      await page.setViewportSize({ width, height: 800 });
      await press(page, 'scenario-menu');
      const menu = await page.locator('#scenario-menu-list').boundingBox();
      const button = await page.getByTestId('scenario-menu').boundingBox();
      if (!menu || !button) throw new Error('the menu is not shown');
      expect(menu.x, `${width} px: its left side`).toBeGreaterThanOrEqual(0);
      expect(menu.x + menu.width, `${width} px: its right side`).toBeLessThanOrEqual(width);
      expect(menu.x < button.x + button.width && button.x < menu.x + menu.width && menu.y > button.y, `${width} px: under its button`).toBe(true);
      await press(page, 'scenario-menu');
      const buttons = await Promise.all(['about', 'factory-link', 'theme-toggle', 'lang-toggle'].map((id) => page.getByTestId(id).boundingBox()));
      const tops = buttons.map((box) => box?.y ?? NaN);
      expect(Math.max(...tops) - Math.min(...tops), `${width} px: the four buttons are in one row`).toBeLessThan(8);
    }
  });

/** Holds back the Khmer texts until they are let through, or cuts them off. */
async function holdTexts(page: Page): Promise<{ letThrough(): void; cutOff(): void }> {
  let settle = (_go: boolean): void => {};
  const held = new Promise<boolean>((resolve) => {
    settle = resolve;
  });
  await page.route(/\/i18n\/km\/index/, async (route) => ((await held) ? route.continue() : route.abort()));
  return { letThrough: () => settle(true), cutOff: () => settle(false) };
}

test('while the Khmer texts load, the page says so in Khmer and shows no English words', async ({ page }) => {
  await without3d(page);
  const texts = await holdTexts(page);
  await page.goto('/?plant&lang=km', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#loading [lang="km"]')).toBeVisible();
  await expect(page.locator('#loading [lang="en"]')).toBeHidden();
  for (const part of ['#bar', '#rail', '#panel', '#log', '#kpis']) await expect(page.locator(part), `${part} waits`).toBeHidden();
  texts.letThrough();
  await waitForClock(page);
  await expect(page.locator('#rail')).toBeVisible();
  await expect(html(page)).toHaveAttribute('lang', 'km');
});

test('where the Khmer texts cannot load, the page opens in English, and its button can be tried again', async ({ page, pageProblems }) => {
  await without3d(page);
  (await holdTexts(page)).cutOff();
  await page.goto('/?plant&lang=km');
  await waitForClock(page);
  await expect(html(page)).toHaveAttribute('lang', 'en');
  await expect(page.locator('#rail')).toBeVisible();
  await expect(page.getByTestId('panel-title')).toHaveText('Select a stage');
  await expect(toggle(page)).toHaveText('ខ្មែរ');
  // The cut line and what the page says of it are the test's doing.
  expect(pageProblems.length).toBeGreaterThan(0);
  expect(pageProblems.filter((problem) => !/i18n\/km\/index|The texts for "km" could not load|ERR_FAILED/.test(problem))).toEqual([]);
  pageProblems.length = 0;
});

interface WalkHook {
  walk(): { on: boolean; machineId: string | null; machines: { id: string; xM: number; zM: number }[] } | null;
  placeInspector(x: number, z: number, heading: number): void;
}
const walking = (page: Page) => page.evaluate(() => (window as unknown as { __scene: WalkHook }).__scene.walk());

test('the names in the 3D view turn to Khmer with the page, and back', async ({ page }) => {
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  const inKhmer = async (): Promise<string[]> => (await textsIn(page, '#viewport')).filter(hasKhmer);
  expect(await inKhmer()).toEqual([]);
  await toggle(page).click();
  await expect(html(page)).toHaveAttribute('lang', 'km');
  await expect.poll(() => leftInEnglish(page, '#viewport')).toEqual([]);
  expect((await inKhmer()).length).toBeGreaterThan(80);
  await toggle(page).click();
  await expect(html(page)).toHaveAttribute('lang', 'en');
  await expect.poll(inKhmer, 'the halls’ names too').toEqual([]);
});

test('the names in the 3D view and the walk are in Khmer, and the round goes on in the other language', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/?debug&lang=km');
  await waitForScene(page);
  await waitForClock(page);
  await page.addStyleTag({ content: '.lil-gui { display: none !important }' });
  const labels = await textsIn(page, '#viewport');
  expect(labels.filter(hasKhmer).length, 'halls, stores, units and states in Khmer; most machines keep their English names').toBeGreaterThan(80);
  expect(await leftInEnglish(page, '#viewport')).toEqual([]);
  const homogenizerLabel = page.locator('.equipment-label', { hasText: 'Homogenizer' }).first();
  await expect(homogenizerLabel, 'a machine keeps its English name').toBeAttached();

  const enter = async (): Promise<void> => {
    await page.getByTestId('walk').click();
    await expect(page.locator('#app')).toHaveAttribute('data-walk', 'on', { timeout: 60_000 });
  };
  await enter();
  await expect(page.getByTestId('walk-goal')).toHaveText('ទឹកដោះគោឆៅ');
  await expect(toggle(page), 'the language is changed outside the walk').toBeHidden();
  const homogenizer = (await walking(page))?.machines.find(({ id }) => id === 'homogenizer');
  if (!homogenizer) throw new Error('no homogenizer to walk up to');
  await page.evaluate(([x, z]) => (window as unknown as { __scene: WalkHook }).__scene.placeInspector(x, z, 0), [homogenizer.xM, homogenizer.zM + 2.6]);
  await expect(page.getByTestId('walk-act')).toContainText('ពិនិត្យ៖ គ្រាប់ខ្លាញ់', { timeout: 20_000 });
  await page.keyboard.press('e');
  await expect(page.getByTestId('walk-record')).toHaveText(/^កត់ត្រា៖ ក្នុងដែនកំណត់/, { timeout: 40_000 });
  expect(await leftInEnglish(page), 'the walk, and the card of a check').toEqual([]);
  await page.keyboard.press('e');
  await page.getByTestId('walk-board-open').click();
  await expect(page.getByTestId('walk-board').locator('[data-check="globules"]')).toHaveAttribute('data-verdict', 'ok');
  expect(await leftInEnglish(page), 'the board').toEqual([]);
  const window = page.viewportSize() ?? { width: 1280, height: 720 };
  for (const [width, height] of [[1024, 768], [390, 844]] as const) {
    await page.setViewportSize({ width, height });
    await afterHudUpdates(page);
    expect(await layoutFaults(page, '.walk'), `the board at ${width} × ${height}, its map with the halls' names`).toEqual([]);
  }
  await page.setViewportSize(window);
  await page.getByTestId('walk-board-open').click();
  await page.getByTestId('walk-leave').click();
  await expect(page.getByTestId('walk-hud')).toBeHidden();

  await toggle(page).click();
  await expect(html(page)).toHaveAttribute('lang', 'en');
  await expect(homogenizerLabel).toBeAttached();
  expect((await textsIn(page, '#viewport')).filter(hasKhmer), 'the 3D view changes with it, and leaves no Khmer').toEqual([]);
  await enter();
  await page.getByTestId('walk-board-open').click();
  await expect(page.getByTestId('walk-sum'), 'the round goes on').toHaveText('1 of 27 checks made: 1 in its limits, 0 out of their limits.');
});

factoryTest('the Factory board in Khmer: signed out, signed in and in 3D, and the button keeps the visit', async ({ page, letReport, pageProblems }) => {
  await page.goto('/factory.html?lang=km');
  const form = page.getByTestId('factory-signin');
  await expect(form.getByRole('heading')).toHaveText('ចូលគណនី');
  expect(await leftInEnglish(page)).toEqual([]);
  await page.getByTestId('signin-submit').click();
  await expect(page.getByTestId('signin-error')).toHaveText(/^បញ្ចូល/);
  await signIn(page, 'wrong password');
  await expect(page.getByTestId('signin-error')).toHaveText('អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។');
  await expect.poll(() => pageProblems.length, 'the 400 is seen').toBeGreaterThan(0);
  pageProblems.length = 0;

  letReport.line('UHT-line 3').status = 'stopped';
  await signIn(page);
  await expect(page.locator(UHT_CARDS)).toHaveCount(3);
  await expect(page.getByTestId('live-state')).toHaveText('ផ្ទាល់');
  await expect(drawOf(page, 'UHT 2')).toHaveText('កំពុងផលិត · 3,150 / 8,000 L/h');
  await expect(lineRow(page, 'UHT- line 2').getByTestId('line-filler')).toHaveText('TBA/19 · 7,500 ប្រអប់/ម៉ោង · 100 ml');
  await expect(lineRow(page, 'UHT-line 3').getByTestId('line-status')).toHaveText('បានឈប់');
  // Let Report's own words stay as they were written there: the lines' names, products and fillers.
  const theirs = new RegExp([...letReport.lines.flatMap(({ name, product, filler }) => [name, product, filler]), EMAIL].filter(Boolean).map((word) => word.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')).join('|'), 'g');
  const left = async (): Promise<string[]> => (await textsIn(page)).filter((text) => hasEnglish(text.replace(theirs, ' ')));
  expect(await left()).toEqual([]);

  await page.getByTestId('view-3d').click();
  await expect(page.getByTestId('scene-uht-UHT 2')).toHaveAttribute('aria-label', 'UHT 2៖ កំពុងផលិត · 3,150 / 8,000 L/h', { timeout: 30_000 });
  await expect(page.getByTestId('scene-line-UHT-line 3')).toHaveAttribute('aria-label', 'UHT-line 3, A3/Speed · 24,000 ប្រអប់/ម៉ោង · 100 ml៖ បានឈប់');
  expect(await left(), 'the 3D floor').toEqual([]);

  // English again: the same visit, the same view, not a word asked of Let Report anew.
  const { length: requests } = letReport.requests;
  await toggle(page).click();
  await expect(html(page)).toHaveAttribute('lang', 'en');
  await expect(page.getByTestId('live-state')).toHaveText('Live');
  await expect(page.getByTestId('view-3d')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('scene-uht-UHT 2')).toHaveAttribute('aria-label', 'UHT 2: Producing · 3,150 of 8,000 L/h', { timeout: 30_000 });
  expect((await uhtCards(page)).map(({ draw }) => draw)).toEqual(['Producing · 2,360 of 4,000 L/h', 'Producing · 3,150 of 8,000 L/h', 'Producing · 2,400 of 4,000 L/h']);
  expect(letReport.requests.length).toBe(requests);
  expect(letReport.sockets.map(({ closed }) => closed), 'the one socket stays open').toEqual([false]);
});

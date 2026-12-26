import type { Page } from '@playwright/test';
import type { WalkDebug } from '../src/scene/debugHook';
import { expect, test } from './fixtures';
import { expectLanded, expectOverview, railButton, showTheme, viewport, waitForClock, waitForScene } from './helpers';

// The QA walk and the full view (phase 33, D39–D41) in the browser: the button brings the inspector in, the keys, the
// mouse and a thumb lead them, a machine in reach has its card, what is written down shows on the board, and leaving
// gives the plant back. How they move, what stops them and what each check reads are the unit tests' (tests/scene/walk/,
// tests/ui/walk/); here only what takes a page. Without a window the browser cannot move a locked mouse, nor take Escape
// for its own full screen: the test makes the movement up, and the full screen's Escape is tried by hand.
//
// Software GL draws a few frames a second, and a frame moves the inspector by 0.1 s at most: so every step waits for a
// state, never for a time, and placeInspector() saves the long ways.

const WALK_TIMEOUT_MS = 180_000;
/** The round's first two checks and how many there are (src/ui/walk/checks.ts, which reads plant.json as only Vite does). */
const FIRST = { id: 'raw-milk', machine: 'silo-b', title: 'Raw milk' } as const;
const SECOND = { machine: 'mixing-tank', title: 'Fat in the milk' } as const;
/** The longest name among the checks: it takes a second line. */
const LONGEST = { id: 'clean-room', title: 'Clean air round the cups' } as const;
const CHECK_COUNT = 27;

const walk = (page: Page): Promise<WalkDebug | null> =>
  page.evaluate(() => (window as unknown as { __scene: { walk(): WalkDebug | null } }).__scene.walk());
/** The walk's state now; the test has failed if nobody walks. */
async function walking(page: Page): Promise<WalkDebug> {
  const state = await walk(page);
  if (!state) throw new Error('nobody walks');
  return state;
}
const expectWalk = (page: Page, message: string, read: (state: WalkDebug) => unknown, timeout = 30_000) =>
  expect.poll(async () => read(await walking(page)), { message, timeout, intervals: [100, 200, 300] });
const place = (page: Page, xM: number, zM: number, headingRad: number): Promise<void> =>
  page.evaluate(
    ([x, z, heading]) => (window as unknown as { __scene: { placeInspector(x: number, z: number, heading: number): void } }).__scene.placeInspector(x, z, heading),
    [xM, zM, headingRad],
  );
/** Puts them down facing a machine, `southM` south of its label. */
async function placeSouthOf(page: Page, id: string, southM: number): Promise<void> {
  const machine = (await walking(page)).machines.find((one) => one.id === id);
  if (!machine) throw new Error(`${id} is not among the machines one can walk up to`);
  await place(page, machine.xM, machine.zM + southM, 0);
}

const app = (page: Page) => page.locator('#app');
const hud = (page: Page) => page.getByTestId('walk-hud');
const prompt = (page: Page) => page.getByTestId('walk-act');
const card = (page: Page) => page.getByTestId('walk-card');
const board = (page: Page) => page.getByTestId('walk-board');

async function enter(page: Page, url = '/?debug'): Promise<void> {
  await page.goto(url);
  await waitForScene(page);
  await waitForClock(page);
  await page.getByTestId('walk').click();
  await expect(app(page), 'the inspector is in the plant').toHaveAttribute('data-walk', 'on', { timeout: 60_000 });
  // The debug panel would lie over the walk's tools.
  await page.addStyleTag({ content: '.lil-gui { display: none !important }' });
}
/** Starts the scenario that the homogenizer shows: its banner comes up, and stays up. Khmer has the machine's English name. */
async function losePressure(page: Page): Promise<void> {
  await page.getByTestId('scenario-menu').click();
  await page.locator('#scenario-menu-list [data-scenario="homogenizerPressureLoss"]').click();
  await expect(page.getByTestId('scenario-banner')).toContainText('Homogenizer');
}
/** Holds a key until `done`. */
async function hold(page: Page, key: string, done: () => Promise<void>): Promise<void> {
  await page.keyboard.down(key);
  try {
    await done();
  } finally {
    await page.keyboard.up(key);
  }
}

test('the walk comes with its button, in chunks of its own: the keys and the mouse lead the inspector, a machine stops them, Escape gives the plant back', async ({ page }) => {
  test.setTimeout(WALK_TIMEOUT_MS);
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  const loaded = () => page.evaluate(() => performance.getEntriesByType('resource').map(({ name }) => name).filter((name) => /\/walk\/|walk\.css/.test(name)));
  expect(await loaded(), 'nothing of the walk is loaded with the page').toEqual([]);
  expect(await walk(page)).toBeNull();

  await page.getByTestId('walk').click();
  await expect(app(page)).toHaveAttribute('data-walk', 'on', { timeout: 60_000 });
  await page.addStyleTag({ content: '.lil-gui { display: none !important }' });
  expect((await loaded()).length).toBeGreaterThan(5);
  await expect(hud(page)).toBeVisible();
  // The view is the whole window: the rail, the log and the KPIs are put away, and nothing scrolls.
  for (const part of ['#rail', '#log', '#kpis', '#panel']) await expect(page.locator(part), part).toBeHidden();
  const box = await viewport(page).boundingBox();
  expect([box?.x, box?.y, box?.width, box?.height].map((px) => Math.round(px ?? -1))).toEqual([0, 0, 1280, 720]);
  expect(await page.evaluate(() => [document.documentElement.scrollHeight, document.documentElement.scrollWidth])).toEqual([720, 1280]);
  await expect(page.getByTestId('walk-goal'), 'the round begins with the raw milk').toHaveText(FIRST.title);
  await expect(page.getByTestId('walk-goal-m')).toHaveText(/^\d+ m$/);
  await expect(page.getByTestId('walk-hall')).toHaveText('Between the halls');

  await test.step('W walks the way the view looks, and Shift runs', async () => {
    await place(page, -50, -0.2, Math.PI / 2);
    await expectWalk(page, 'placed', ({ xM }) => Math.round(xM)).toBe(-50);
    await hold(page, 'w', async () => {
      await expectWalk(page, 'they go east', ({ xM }) => xM > -48.5).toBe(true);
      expect((await walking(page)).speedMps).toBeCloseTo(1.5, 1);
      await hold(page, 'Shift', () => expectWalk(page, 'they run', ({ speedMps }) => speedMps > 3).toBe(true));
    });
    await expectWalk(page, 'they stand', ({ speedMps }) => speedMps).toBe(0);
  });

  await test.step('a machine stops them, and its card is offered', async () => {
    await placeSouthOf(page, 'homogenizer', 3.4);
    await expectWalk(page, 'placed', ({ zone }) => zone).toBe('process');
    await expect(page.getByTestId('walk-hall')).toHaveText('UHT process hall');
    await hold(page, 'ArrowUp', () => expectWalk(page, 'in reach', ({ machineId }) => machineId).toBe('homogenizer'));
    await expect(prompt(page)).toContainText('Check: Fat globules');
    const machine = (await walking(page)).machines.find(({ id }) => id === 'homogenizer');
    expect((await walking(page)).zM, 'in front of it').toBeGreaterThan((machine?.zM ?? 0) + 0.5);
  });

  await test.step('a drag turns the view, the wheel moves it off, V shows it through their eyes', async () => {
    const before = await walking(page);
    await page.mouse.move(640, 300);
    await page.mouse.down();
    await page.mouse.move(840, 300, { steps: 4 });
    await page.mouse.up();
    await expectWalk(page, 'turned to the right', ({ viewRad }) => Math.sin(viewRad - before.viewRad) > 0.5).toBe(true);
    expect((await walking(page)).goalId, 'a drag is no click on a machine').toBe(before.goalId);
    const nearM = (await walking(page)).cameraM;
    await place(page, -30, -0.2, Math.PI / 2);
    await page.mouse.wheel(0, 500);
    await page.mouse.wheel(0, 500);
    await expectWalk(page, 'further off', ({ cameraM }) => cameraM > nearM + 0.5).toBe(true);
    await page.keyboard.press('v');
    await expectWalk(page, 'their eyes', ({ camera, cameraM }) => camera === 'first' && cameraM < 0.6).toBe(true);
    await page.keyboard.press('v');
    await expectWalk(page, 'behind them', ({ camera, cameraM }) => camera === 'follow' && cameraM > 1.5).toBe(true);
  });

  await test.step('L: the mouse looks round without a button held; Escape gives the mouse back and stays in the plant', async () => {
    const locked = () => page.evaluate(() => document.pointerLockElement?.id ?? null);
    const { viewRad } = await walking(page);
    await page.keyboard.press('l');
    await expect.poll(locked).toBe('viewport');
    await page.evaluate(() => document.dispatchEvent(new MouseEvent('mousemove', { movementX: 200, movementY: 10, bubbles: true })));
    await expectWalk(page, 'turned to the right', (state) => Math.sin(state.viewRad - viewRad) > 0.5).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(locked).toBeNull();
    await expect(app(page)).toHaveAttribute('data-walk', 'on');
  });

  await test.step('Escape leaves, and the plant is as it was', async () => {
    await page.keyboard.press('Escape');
    await expect(app(page)).not.toHaveAttribute('data-walk', /./);
    await expect(app(page)).not.toHaveAttribute('data-full', /./);
    expect(await walk(page)).toBeNull();
    await expect(hud(page)).toBeHidden();
    for (const part of ['#rail', '#log', '#kpis', '#panel']) await expect(page.locator(part), part).toBeVisible();
    await expectOverview(page);
    // A stage picked now takes the camera again.
    await railButton(page, 4).click();
    await expectLanded(page, 4);
  });
});

test('G takes them to the next check and opens its card; E writes it down and G goes on; the board shows what was found', async ({ page }) => {
  test.setTimeout(WALK_TIMEOUT_MS);
  await enter(page);
  await placeSouthOf(page, FIRST.machine, 7);
  await page.keyboard.press('g');
  await expectWalk(page, 'on their way by themselves', ({ auto, goalId }) => [auto, goalId]).toEqual([true, FIRST.machine]);
  await expect(card(page), 'the card opens as they arrive').toBeVisible({ timeout: 40_000 });
  await expect(page.getByTestId('walk-card-title')).toHaveText(FIRST.title);
  // Its readings, live, each with its limit and a lamp.
  const readings = page.getByTestId('walk-readings');
  await expect(readings).toContainText(/\d+\.\d °C/);
  await expect(readings).toContainText('at most 6 °C');
  await expect(readings.locator('.lamp').first()).toHaveAttribute('data-status', 'ok');
  await expectWalk(page, 'a bottle of milk held up', ({ sample }) => sample).toBe('bottle');

  await expect(page.getByTestId('walk-record')).toHaveText(/^Write down: in its limits/);
  await page.keyboard.press('e');
  await expect(page.getByTestId('walk-done')).toContainText('in its limits');
  await expect(page.getByTestId('walk-goal')).toHaveText(SECOND.title);
  // G again: the card shuts, and they are off to the next one.
  await expect(page.getByTestId('walk-next')).toContainText(SECOND.title);
  await page.keyboard.press('g');
  await expect(card(page)).toBeHidden();
  await expectWalk(page, 'on to the next', ({ auto, goalId }) => [auto, goalId]).toEqual([true, SECOND.machine]);

  await test.step('the board: the result, and a check picked there is where they go', async () => {
    await page.keyboard.press('m');
    await expect(board(page)).toBeVisible();
    await expect(page.getByTestId('walk-sum')).toHaveText('1 of 27 checks made: 1 in its limits, 0 out of their limits.');
    const row = (id: string) => board(page).locator(`[data-check="${id}"]`);
    await expect(row(FIRST.id)).toHaveAttribute('data-verdict', 'ok');
    await expect(row(FIRST.id)).toContainText('in its limits');
    await expect(board(page).locator('[data-check]')).toHaveCount(CHECK_COUNT);
    await expect(board(page).locator('.map-check')).toHaveCount(CHECK_COUNT);
    await row('globules').click();
    await expect(board(page)).toBeHidden();
    await expect(page.getByTestId('walk-goal')).toHaveText('Fat globules');
    await expectWalk(page, 'there', ({ auto, goalId }) => [auto, goalId]).toEqual([true, 'homogenizer']);
  });

  await test.step('a machine without a check says what it does, and Escape closes one thing at a time', async () => {
    await placeSouthOf(page, 'separator', 2.4);
    await expect(prompt(page)).toHaveText(/Look at: Separator/, { timeout: 20_000 });
    await prompt(page).click();
    await expect(page.getByTestId('walk-card-title')).toHaveText('Separator');
    await expect(card(page)).toContainText('light cream');
    await expect(page.getByTestId('walk-record')).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(card(page)).toBeHidden();
    await expect(app(page), 'still in the plant').toHaveAttribute('data-walk', 'on');
  });

  await test.step('left and begun again, they stand where they were and the round goes on', async () => {
    const { xM, zM } = await walking(page);
    await page.getByTestId('walk-leave').click();
    await expect(hud(page)).toBeHidden();
    await page.getByTestId('walk').click();
    await expect(app(page)).toHaveAttribute('data-walk', 'on');
    const again = await walking(page);
    expect(Math.hypot(again.xM - xM, again.zM - zM)).toBeLessThan(0.5);
    await page.keyboard.press('m');
    await expect(page.getByTestId('walk-sum')).toContainText('1 of 27 checks made');
  });
});

test('a fault shows at its machine: with the homogenizer’s pressure lost, its fat globules are out of their limits, and the board says by what', async ({ page }) => {
  test.setTimeout(WALK_TIMEOUT_MS);
  await enter(page);
  await losePressure(page);
  await expect(app(page), 'a fault does not end the walk').toHaveAttribute('data-walk', 'on');
  await placeSouthOf(page, 'homogenizer', 2.6);
  await expect(prompt(page)).toContainText('Check: Fat globules', { timeout: 20_000 });
  await page.keyboard.press('e');
  await expect(page.getByTestId('walk-record'), 'the card follows the plant').toHaveText(/^Write down: out of its limits/, { timeout: 40_000 });
  await expect(page.getByTestId('walk-readings').locator('[data-status="bad"]').first()).toBeVisible();
  await page.getByTestId('walk-record').click();
  await page.getByTestId('walk-board-open').click();
  const row = board(page).locator('[data-check="globules"]');
  await expect(row).toHaveAttribute('data-verdict', 'bad');
  await expect(row).toContainText('out of its limits');
  await expect(row.locator('.walk-found')).toHaveText(/\d.*(at most|at least) \d/);
});

test('the full view: F and its button put the rail, the log and the KPIs away; the picked stage’s panel floats, and Escape closes that first', async ({ page }) => {
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  await page.addStyleTag({ content: '.lil-gui { display: none !important }' });
  await railButton(page, 4).click();
  await expectLanded(page, 4);
  await page.keyboard.press('f');
  await expect(app(page)).toHaveAttribute('data-full', 'true');
  await expect(page.getByTestId('full-view')).toHaveText('Leave full view');
  for (const part of ['#rail', '#log', '#kpis']) await expect(page.locator(part), part).toBeHidden();
  await expect(page.getByTestId('sim-clock'), 'the clock stays').toBeVisible();
  const box = await viewport(page).boundingBox();
  expect([box?.x, box?.y, box?.width, box?.height].map((px) => Math.round(px ?? -1))).toEqual([0, 0, 1280, 720]);

  // What the picked stage reads floats over the plant; with none picked there is nothing to float.
  await expect(page.locator('#panel')).toBeVisible();
  await expect(page.locator('#panel')).toContainText('UHT');
  await page.keyboard.press('Escape');
  await expect(viewport(page), 'the whole plant again').not.toHaveAttribute('data-focus-stage', /\d/, { timeout: 15_000 });
  await expect(page.locator('#panel')).toBeHidden();
  await expect(app(page), 'the view stays full').toHaveAttribute('data-full', 'true');
  await page.keyboard.press('Escape');
  await expect(app(page)).not.toHaveAttribute('data-full', /./);
  await expect(page.locator('#rail')).toBeVisible();
  await expect(page.getByTestId('full-view')).toHaveText('Full view');

  await page.getByTestId('full-view').click();
  await expect(app(page)).toHaveAttribute('data-full', 'true');
  await page.getByTestId('full-view').click();
  await expect(app(page)).not.toHaveAttribute('data-full', /./);
});

/** Holds back every request for a file until it is let through. */
async function holdBack(page: Page, file: RegExp): Promise<() => void> {
  let letThrough = (): void => {};
  const held = new Promise<void>((resolve) => {
    letThrough = resolve;
  });
  await page.route(file, async (route) => {
    await held;
    await route.continue();
  });
  return letThrough;
}

test('while the walk loads the view says so; Escape calls it off, and asked for again it begins once it is there', async ({ page }) => {
  const screen = await holdBack(page, /\/walk\/walkHud/);
  const mode = await holdBack(page, /\/walk\/walkMode/);
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  const wait = page.getByTestId('view-wait');
  await expect(wait).toBeHidden();
  const callOffAndAskAgain = async (): Promise<void> => {
    await expect(wait).toBeVisible();
    await expect(wait).toHaveText('Getting the inspector ready…');
    await page.keyboard.press('Escape');
    await expect(wait).toBeHidden();
    await expect(app(page)).not.toHaveAttribute('data-full', /./);
    await expect(page.locator('#rail')).toBeVisible();
    await page.getByTestId('walk').click();
    await expect(wait).toBeVisible();
  };
  await page.getByTestId('walk').click();
  await callOffAndAskAgain();
  await expect(hud(page)).toHaveCount(0);
  screen();
  await expect(hud(page), 'its screen is there, its 3D side still on the way').toBeAttached();
  await callOffAndAskAgain();
  mode();
  await expect(app(page)).toHaveAttribute('data-walk', 'on', { timeout: 60_000 });
  await expect(wait).toBeHidden();
  await expect(hud(page)).toBeVisible();
});

test('a walk that cannot load says so, and the plant is still there to watch', async ({ page, pageProblems }) => {
  const chunk = /\/walk\/walkHud/;
  await page.route(chunk, (route) => route.abort());
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  await page.getByTestId('walk').click();
  await expect(page.getByTestId('view-note')).toHaveText('The walk could not load. Check the connection and try again, or reload the page.');
  await expect(app(page)).not.toHaveAttribute('data-walk', /./);
  await expect(app(page)).not.toHaveAttribute('data-full', /./);
  await expect(page.locator('#rail')).toBeVisible();
  // The browser's own word for the file, and ours for the walk; nothing else went wrong.
  expect(pageProblems.filter((problem) => !/walkHud|The walk could not load|net::ERR_FAILED/.test(problem))).toEqual([]);
  pageProblems.length = 0;

  // With the connection back a second try brings it, in its own styles.
  await page.unroute(chunk);
  await page.getByTestId('walk').click();
  await expect(page.getByTestId('view-note')).toBeHidden();
  await expect(app(page)).toHaveAttribute('data-walk', 'on', { timeout: 60_000 });
  await expect(page.getByTestId('walk-go')).toBeVisible();
  await expect(hud(page).locator('.walk-tools')).toHaveCSS('position', 'absolute');
});

/** What lies over the plant in the walk, and in the full view without it. */
const WALK_PARTS = '.walk > :not(.visually-hidden, .walk-side), .walk-side > *, .bar, .overlay-scenario';
const FULL_PARTS = '.bar, .view-tools, .panel, .view > .overlay';

/** Of the parts that show, every two that cover each other, and every one that leaves the window. */
const covered = (page: Page, selector = WALK_PARTS): Promise<string[]> =>
  page.evaluate((all) => {
    const parts = [...document.querySelectorAll<HTMLElement>(all)]
      .map((node) => ({ name: node.dataset.testid ?? node.className, box: node.getBoundingClientRect() }))
      .filter(({ box }) => box.width > 0 && box.height > 0);
    const pairs: string[] = [];
    parts.forEach((a, i) => {
      if (a.box.left < -0.5 || a.box.top < -0.5 || a.box.right > innerWidth + 0.5 || a.box.bottom > innerHeight + 0.5) pairs.push(`${a.name} leaves the window`);
      for (const b of parts.slice(i + 1)) {
        const wide = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const high = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        if (wide > 0.5 && high > 0.5) pairs.push(`${a.name} and ${b.name}`);
      }
    });
    return pairs;
  }, selector);

/** Text on the walk's screen that its own box cuts: at the end, or the tails of its g, j and y. */
const cutText = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('.walk :not(.visually-hidden, svg, svg *)')]
      .filter((node) => getComputedStyle(node).overflowY !== 'visible' && [...node.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim()))
      .filter((node) => node.clientHeight > 0 && (node.scrollHeight > node.clientHeight || node.scrollWidth > node.clientWidth))
      .map((node) => node.textContent ?? ''),
  );

/** The walk's screen in each of its states: on the way to the check with the longest name, its card, written down, the board. */
async function expectNothingCovered(page: Page, size: string): Promise<void> {
  await page.getByTestId('walk-board-open').click();
  await expect(board(page)).toBeVisible();
  await board(page).evaluate((node) => Promise.all(node.getAnimations({ subtree: true }).map((one) => one.finished)));
  expect(await covered(page), `${size}, with the board`).toEqual([]);
  expect(await cutText(page), `${size}, with the board: text cut off`).toEqual([]);
  await board(page).locator(`[data-check="${LONGEST.id}"]`).click();
  await expect(board(page)).toBeHidden();
  await expect(page.getByTestId('walk-goal')).toHaveText(LONGEST.title);
  await placeSouthOf(page, 'homogenizer', 2.6);
  await expect(prompt(page)).toBeVisible({ timeout: 20_000 });
  expect(await covered(page), `${size}, by a machine`).toEqual([]);
  expect(await cutText(page), `${size}, by a machine: text cut off`).toEqual([]);
  await prompt(page).click();
  await expect(card(page)).toBeVisible();
  await card(page).evaluate((node) => Promise.all(node.getAnimations({ subtree: true }).map((one) => one.finished)));
  expect(await covered(page), `${size}, with a card`).toEqual([]);
  expect(await cutText(page), `${size}, with a card: text cut off`).toEqual([]);
  await page.getByTestId('walk-record').click();
  await expect(page.getByTestId('walk-done')).toBeVisible();
  expect(await covered(page), `${size}, written down`).toEqual([]);
  expect(await cutText(page), `${size}, written down: text cut off`).toEqual([]);
  await page.getByTestId('walk-card-close').click();
  await expect(card(page)).toBeHidden();
}

test('nothing on the walk’s screen covers anything else or cuts its text, with a scenario’s banner over it, from a desk’s window to a laptop’s at 200 %', async ({ page }) => {
  test.setTimeout(WALK_TIMEOUT_MS);
  await page.goto('/?debug');
  await waitForClock(page);
  await showTheme(page, 'light');
  await page.addStyleTag({ content: '.lil-gui { display: none !important }' });
  await losePressure(page);
  await page.getByTestId('walk').click();
  await expect(app(page)).toHaveAttribute('data-walk', 'on', { timeout: 60_000 });
  for (const [width, height] of [[1280, 720], [1024, 640], [960, 540], [720, 450]] as const) {
    await page.setViewportSize({ width, height });
    await expectNothingCovered(page, `${width} × ${height}`);
  }
});

// In both languages: the bar's words are longer in Khmer.
for (const lang of ['en', 'km'])
  test(`nothing in the full view (${lang}) covers anything else, from a desk’s window to a phone’s: the bar, the buttons, a scenario’s banner, a stage’s panel, the tour`, async ({ page }) => {
    await page.goto(`/?debug&lang=${lang}`);
    await waitForScene(page);
    await waitForClock(page);
    await page.addStyleTag({ content: '.lil-gui { display: none !important }' });
    const expectClear = async (what: string): Promise<void> => {
      for (const [width, height] of [[1280, 720], [1160, 820], [1024, 640], [800, 600], [667, 375], [390, 844]] as const) {
        await page.setViewportSize({ width, height });
        await expect.poll(() => covered(page, FULL_PARTS), { message: `${width} × ${height}, ${what}` }).toEqual([]);
        await expect(page.getByTestId('full-view'), `${width} × ${height}: the way back`).toBeInViewport();
      }
    };
    await losePressure(page);
    await railButton(page, 3).click();
    await page.getByTestId('full-view').click();
    await expect(app(page)).toHaveAttribute('data-full', 'true');
    await expect(page.locator('#panel')).toBeVisible();
    await expectClear('with a stage’s panel');
    await page.keyboard.press('Escape');
    await expect(page.locator('#panel')).toBeHidden();
    await expect(page.getByTestId('scenario-banner')).toBeVisible();
    await expectClear('with the banner');

    await page.getByTestId('full-view').click();
    await page.getByTestId('tour').click();
    await page.getByTestId('full-view').click();
    await expect(page.getByTestId('tour-caption')).toBeVisible();
    await expectClear('with the tour');
    await expect(page.getByTestId('tour-caption'), 'the tour goes on').toBeVisible();
  });

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('a thumb on the stick walks while the other turns the view, a tap opens the card, and nothing is covered or cut', async ({ page }) => {
    test.setTimeout(WALK_TIMEOUT_MS);
    await enter(page);
    await expect(page.getByTestId('walk-hints'), 'no keys to tell of').toBeHidden();
    await place(page, -50, -0.2, Math.PI / 2);
    await expectWalk(page, 'placed', ({ xM }) => Math.round(xM)).toBe(-50);
    const { viewRad } = await walking(page);

    const box = await page.getByTestId('walk-stick').boundingBox();
    if (!box) throw new Error('no stick');
    const thumb = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };
    const finger = { x: 300, y: 380, id: 2 };
    const touch = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => touch.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart', [thumb]);
    const pushed = { ...thumb, y: thumb.y - 50 };
    await send('touchMove', [pushed]);
    await expectWalk(page, 'they walk east', ({ xM }) => xM > -49).toBe(true);
    await send('touchStart', [pushed, finger]);
    await send('touchMove', [pushed, { ...finger, x: 340 }]);
    await send('touchMove', [pushed, { ...finger, x: 380 }]);
    await expectWalk(page, 'the view turns the while', (state) => Math.sin(state.viewRad - viewRad) > 0.2).toBe(true);
    expect((await walking(page)).speedMps).toBeGreaterThan(1);
    await send('touchEnd', []);
    await expectWalk(page, 'they stand', ({ speedMps }) => speedMps).toBe(0);

    await expectNothingCovered(page, '390 × 844');
    await page.setViewportSize({ width: 844, height: 390 });
    await expectNothingCovered(page, '844 × 390');
    await page.setViewportSize({ width: 360, height: 640 });
    await expectNothingCovered(page, '360 × 640');
    await page.setViewportSize({ width: 820, height: 1180 });
    await expectNothingCovered(page, '820 × 1180, a tablet');
    expect(await page.evaluate(() => [document.documentElement.scrollWidth <= innerWidth, scrollY]), 'nothing scrolls').toEqual([true, 0]);
  });
});

test('for a viewer who asks for less motion the camera does not fly: it stands behind the inspector at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  // Every place the camera takes from now on, read once a frame.
  await page.evaluate(() => {
    const seen: { on: boolean; yM: number }[] = [];
    const { __scene: scene } = window as unknown as { __scene: { cameraPosition(): number[]; walk(): unknown } };
    (window as unknown as { seen: typeof seen }).seen = seen;
    const look = (): void => {
      seen.push({ on: scene.walk() !== null, yM: scene.cameraPosition()[1] });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.getByTestId('walk').click();
  await expect(app(page)).toHaveAttribute('data-walk', 'on', { timeout: 60_000 });
  await expectWalk(page, 'behind them', ({ cameraM }) => cameraM > 1 && cameraM < 5).toBe(true);
  const heights = await page.evaluate(() => (window as unknown as { seen: { on: boolean; yM: number }[] }).seen.map(({ yM }) => yM));
  // High over the plant, or behind their shoulder: nowhere between.
  expect(heights.filter((yM) => yM > 4 && yM < 20)).toEqual([]);
});

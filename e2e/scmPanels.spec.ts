import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { expect, test } from './fixtures';
import { railButton, showOnRail, waitForClock } from './helpers';

// The condensed milk line's panels in the browser (phase 32), on the live sim: each stage's process flow with a live
// reading at each step, the canning line in words with its histogram and its notes, the can store's batches, and the
// evaporator holding its milk back when it is set too thin. What each text says in each state is the unit tests'
// (tests/ui/scmRows, scmFlow, scmNotes and scmPanels); here only what shows on screen.

const FLOW = (JSON.parse(readFileSync(new URL('../src/data/scmFlow.json', import.meta.url), 'utf8')) as { stages: { stage: number; steps: { id: string; name: string }[] }[] }).stages;
const flow = (page: Page) => page.getByTestId('process-flow');
const step = (page: Page, id: string) => flow(page).locator(`.flow-step[data-step="${id}"]`);
const stateText = (page: Page, key: string) => page.locator(`#panel [data-state-key="${key}"] dd`);
const stateLamp = (page: Page, key: string) => page.locator(`#panel [data-state-key="${key}"] .lamp`);
const note = (page: Page, id: string) => page.locator(`[data-testid="machine-notes"][data-note="${id}"]`);
const logTexts = (page: Page): Promise<string[]> => page.locator('#log [data-testid="event-log"] .log-text').allTextContents();

async function select(page: Page, stage: number): Promise<void> {
  await showOnRail(page, stage);
  await railButton(page, stage).click();
  await expect(railButton(page, stage)).toHaveAttribute('aria-current', 'true');
}

test('each condensed milk stage shows its process flow, step by step, with a live reading at each step', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/?plant');
  await waitForClock(page);
  expect(FLOW.map(({ stage }) => stage)).toEqual([17, 18, 19, 20, 21, 22]);
  for (const { stage, steps } of FLOW) {
    await select(page, stage);
    await expect(flow(page)).toHaveAttribute('data-stage', String(stage));
    await expect(flow(page).locator('.flow-name')).toHaveText(steps.map((each) => each.name));
    for (const reading of await flow(page).locator('.flow-reading').allTextContents()) expect(reading.trim(), `stage ${stage}`).not.toMatch(/^—?$/);
    await expect(flow(page).locator('.flow-does')).toHaveCount(steps.length);
  }
  // The opening on stage 20: tank 1 feeds the filler, tank 2's lactose settles, tank 3 fills, tank 4 waits its turn.
  await select(page, 20);
  await expect(step(page, 'tank1').locator('.flow-reading')).toHaveText(/^Feeding the filler · \d\d % left$/);
  await expect(step(page, 'tank1')).toHaveAttribute('data-state', 'flow');
  await expect(step(page, 'tank2').locator('.flow-reading')).toHaveText(/^Crystallizing · 9\d % done at 18\.\d °C · ready in /);
  await expect(step(page, 'tank3').locator('.flow-reading')).toHaveText(/^Filling · \d\d % /);
  await expect(step(page, 'tank4').locator('.flow-reading')).toHaveText('Empty · rinsed, waiting to fill');
});

test('stage 21 reads the Elmar filler and the Angelus seamer in words, weighs the cans, explains its machines and follows its slider', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/?plant');
  await waitForClock(page);
  await select(page, 21);
  await expect(stateText(page, 'scmCanning')).toHaveText('Running · 210 cans a minute');
  await expect(stateText(page, 'scmBatch')).toHaveText(/^SCM-008-1 · [\d,]+ cans? · best before day 373$/);
  await expect(stateText(page, 'scmFiller')).toHaveText('15.0 rpm · 14 pistons, stroke 79.9 mm');
  await expect(stateText(page, 'scmFill')).toHaveText(/^\d{3}\.\d g · passes 385–411 g$/);
  await expect(stateText(page, 'scmSeamer')).toHaveText('35.0 rpm · 6 heads, a can each a turn');
  await expect(stateText(page, 'scmTeardown')).toHaveText(/^Passed day \d · \d\d:\d\d · overlap [56]\d % or more, tightness [78]\d %$/);
  await expect(stateText(page, 'scmSupply')).toHaveText(/^Cans \d{1,3} % · lids \d{1,3} %$/);
  for (const key of ['scmCanning', 'scmBatch', 'scmFiller', 'scmSeamer', 'scmTeardown']) await expect(stateLamp(page, key), key).toHaveAttribute('data-status', 'ok');

  // The can weights, with their numbers in words for a screen reader.
  const histogram = page.getByTestId('fill-histogram');
  await expect(histogram).toBeVisible();
  await expect(page.getByTestId('fill-histogram-summary')).toHaveText(/^SCM-008-1: [\d,]+ cans, mean 39[78]\.\d g, /);
  await expect(histogram.locator('[role="img"]')).toHaveAttribute('aria-label', /SCM-008-1: /);
  expect(await histogram.locator('.fill-hist-bar').count()).toBe(32);

  // A note for each machine: the filler's and the seamer's open, the others when asked.
  await expect(page.locator('[data-testid="machine-notes"] .notes-title')).toHaveText([
    'The Elmar piston filler',
    'The Angelus can seamer',
    'The can sterilizer',
    'The checkweigher',
    'The seam bench',
  ]);
  await expect(page.locator('[data-testid="machine-notes"] details[open]')).toHaveCount(2);
  await expect(note(page, 'elmarFiller').locator('.notes-fact[data-fact="Speed"] dd')).toHaveText('15.0 rpm · 12,600 cans/h');
  await expect(note(page, 'angelusSeamer').locator('.notes-fact[data-fact="Lowest overlap"] dd')).toHaveText(/^[56]\d %, must be 55 % or more$/);
  await note(page, 'seamBench').locator('summary').click();
  await expect(note(page, 'seamBench').locator('.notes-fact[data-fact="Teardowns so far"] dd')).toHaveText('0 passed · 0 failed');

  // The rate slider: its End key sends 18,000 cans/h, 300 a minute, and the strip follows.
  const slider = page.getByTestId('setpoint-scmRateCansPerH');
  await expect(page.getByTestId('setpoint-scmRateCansPerH-value')).toHaveText('12,600 cans/h');
  await slider.focus();
  await page.keyboard.press('End');
  await expect(page.getByTestId('setpoint-scmRateCansPerH-value')).toHaveText('18,000 cans/h');
  await expect(stateText(page, 'scmCanning')).toHaveText('Running · 300 cans a minute');
  await expect(page.locator('#kpis [data-kpi="cans"] [data-kpi-value]')).toHaveText('18,000 /h');
});

test('set too thin, the evaporator holds its milk back until the sugar ratio is in its limits again, and the store lists its batches', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/?plant');
  await waitForClock(page);
  await select(page, 18);
  await expect(stateText(page, 'scmEvaporator')).toHaveText('Sending condensed milk forward');
  await expect(note(page, 'scmEvaporator').locator('.notes-fact[data-fact="Total solids"] dd')).toHaveText('74.0 %, set to 74.0 %');
  const slider = page.getByTestId('setpoint-scmSolidsPct');
  const ratioCard = page.locator('#kpis [data-kpi="sugarRatio"]');
  await expect(ratioCard).not.toHaveAttribute('data-s', /./);
  // Home sets 72%, whose water holds 61.3% sugar: under 62.5% after some 3 sim minutes (H140), where yeasts can grow.
  await slider.focus();
  await page.keyboard.press('Home');
  await expect(page.getByTestId('setpoint-scmSolidsPct-value')).toHaveText('72.0 %');
  await page.getByTestId('speed-100').click();
  await expect(stateText(page, 'scmEvaporator')).toHaveText('Held back: the sugar ratio is out of its limits', { timeout: 60_000 });
  await expect(ratioCard).toHaveAttribute('data-s', 'bad');
  await expect(railButton(page, 18).locator('[data-status]')).toHaveAttribute('data-status', 'bad');
  await expect(step(page, 'densityMeter')).toHaveAttribute('data-state', 'bad');
  await expect.poll(async () => (await logTexts(page)).some((text) => /^Evaporator holds its milk back: 7\d\.\d% total solids leaves 6\d\.\d% sugar in the water, under 62\.5%, where yeasts can grow$/.test(text))).toBe(true);
  // Set back to 74% (four Page Ups of 0.4% and four steps of 0.1%, or any mix: the value says when), it goes forward again.
  await slider.focus();
  for (let press = 0; press < 40; press++) {
    if ((await page.getByTestId('setpoint-scmSolidsPct-value').textContent()) === '74.0 %') break;
    await page.keyboard.press('ArrowRight');
  }
  await expect(page.getByTestId('setpoint-scmSolidsPct-value')).toHaveText('74.0 %');
  await expect(stateText(page, 'scmEvaporator')).toHaveText('Sending condensed milk forward', { timeout: 60_000 });
  await expect(ratioCard).not.toHaveAttribute('data-s', /./);

  await select(page, 22);
  const batches = page.getByTestId('scm-batch-list');
  await expect(batches.getByRole('heading', { name: 'Batches in the can store' })).toBeVisible();
  await expect(batches.locator('[data-batch="SCM-002-3"]')).toContainText('39 pallets · released to ship');
  await expect(batches.locator('[data-batch="SCM-003-1"]')).toContainText(/44 pallets · on hold, plates read in /);
  await expect(batches.locator('[data-batch="SCM-008-1"]')).toContainText('being filled');
});

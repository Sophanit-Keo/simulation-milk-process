import type { Page } from '@playwright/test';
import { STAGE_VIEWS } from '../src/scene/layout';
import { expect, test } from './fixtures';
import {
  OPENING_STATUS,
  SCM_STAGES,
  expectOverview,
  expectSelected,
  railButton,
  sceneCall,
  showOnRail,
  steadyStagePoint,
  waitForClock,
  waitForScene,
  wholePlantButton,
} from './helpers';

// The condensed milk hall (phase 32): stages 17–22 on the rail under "Condensed milk", each selectable from the rail and
// by a click on its machines, the camera at its stop, the panel reading the values the line opens with (D38), its lamp
// green, and the KPI strip showing the line's five cards while one of its stages is selected. How the rail's groups fold
// is yogurtWing.spec.ts's.

/** Six stages, each a fly and a panel on software GL. */
const HALL_TIMEOUT_MS = 240_000;

/** What the camera looks at, from the ?debug hook. */
const cameraTargetM = (page: Page): Promise<number[]> =>
  page.evaluate(() => (window as unknown as { __scene: { cameraTarget(): number[] } }).__scene.cameraTarget());

/** Which KPI group the strip shows. */
const shownKpiLine = (page: Page): Promise<string | null> =>
  page.evaluate(() => document.querySelector('#kpis [data-shown="true"]')?.getAttribute('data-line') ?? null);

test('each condensed milk stage selects from the rail: the camera at its stop, its opening values, a green lamp, the line\'s KPIs', async ({ page }) => {
  test.setTimeout(HALL_TIMEOUT_MS);
  await page.goto('/?debug');
  await waitForScene(page);
  await waitForClock(page);
  expect(await shownKpiLine(page), 'the milk KPIs at the opening').toBe('uht');
  for (const stage of SCM_STAGES) {
    await test.step(`rail-stage-${stage.id}, ${stage.shortName}`, async () => {
      await showOnRail(page, stage.id);
      await railButton(page, stage.id).click();
      await expectSelected(page, stage, { staticValues: true });
      const targetM = await cameraTargetM(page);
      const focus = STAGE_VIEWS[stage.id].focusM;
      expect(Math.hypot(targetM[0] - focus[0], targetM[1] - focus[1], targetM[2] - focus[2]), `stage ${stage.id}: the camera looks at its stop`).toBeLessThan(0.05);
      expect(OPENING_STATUS[stage.id], `stage ${stage.id} opens green`).toBe('ok');
      await expect(railButton(page, stage.id).locator('[data-status]')).toHaveAttribute('data-status', 'ok');
      expect(await shownKpiLine(page), `stage ${stage.id}: the condensed milk KPIs`).toBe('scm');
    });
  }
  const cards = page.locator('#kpis [data-line="scm"]');
  await expect(cards.locator('[data-kpi]')).toHaveCount(5);
  await expect(cards.locator('[data-kpi="scmMade"] [data-kpi-value]')).toHaveText('6,000 kg/h');
  await expect(cards.locator('[data-kpi="sugarRatio"] [data-kpi-value]')).toHaveText('63.6 %');
  await expect(cards.locator('[data-kpi="crystals"] [data-kpi-value]')).toHaveText('9.3 µm');
  await expect(cards.locator('[data-kpi="cans"] [data-kpi-value]')).toHaveText('12,600 /h');
  // The other lines' stages and the whole plant bring their own KPIs back.
  await showOnRail(page, 13);
  await railButton(page, 13).click();
  await expect.poll(() => shownKpiLine(page)).toBe('yogurt');
  await showOnRail(page, 18);
  await railButton(page, 18).click();
  await expect.poll(() => shownKpiLine(page)).toBe('scm');
  await wholePlantButton(page).click();
  await expectOverview(page);
  expect(await shownKpiLine(page)).toBe('uht');
});

test('each condensed milk stage selects by a click on its machines from the overview', async ({ page }) => {
  test.setTimeout(HALL_TIMEOUT_MS);
  await page.goto('/?mock&debug');
  await waitForScene(page);
  await waitForClock(page);
  for (const [index, stage] of SCM_STAGES.entries()) {
    await test.step(`click on stage ${stage.id}, ${stage.shortName}`, async () => {
      if (index > 0) {
        await wholePlantButton(page).click();
        await expectOverview(page);
      }
      const point = await steadyStagePoint(page, stage.id, 'it shows from the overview');
      await page.mouse.click(point.x, point.y);
      await expectSelected(page, stage);
      expect(await sceneCall(page, 'focusStage')).toBe(stage.id);
    });
  }
});

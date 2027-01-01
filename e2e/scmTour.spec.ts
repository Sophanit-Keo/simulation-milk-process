import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { expectLanded, expectOverview, SCM_STAGES, waitForClock, withoutGuide } from './helpers';

// The condensed milk line's tour in the browser (phase 32): "Tour" in the line's rail header walks stages 17–22, 20 s at
// each, about 2 minutes, with each stage's two caption lines; Stop ends it, and starting another line's tour does too.
// So it goes for whoever has chosen the captions alone (phase 35); with a guide: guide.spec.ts.

const scmButton = (page: Page) => page.getByTestId('tour-scm');
const scmCaption = (page: Page) => page.getByTestId('tour-caption-scm');

test('the condensed milk tour flies to stage 17 with its caption, moves on to stage 18 after 20 s, and stops', async ({ page }) => {
  test.setTimeout(180_000);
  await withoutGuide(page);
  await page.goto('/?plant');
  await waitForClock(page);
  await expect(scmButton(page)).toHaveText('Tour');
  await expect(scmButton(page)).toHaveAccessibleName('Condensed milk tour');
  await expect(page.getByTestId('rail-group-scm').locator('..').getByTestId('tour-scm')).toBeVisible();
  await expect(scmButton(page)).toHaveAttribute('title', /stages 17 to 22 .* about 2 minutes/);
  await scmButton(page).click();
  await expect(scmButton(page)).toHaveAttribute('aria-pressed', 'true');
  const [first, second] = SCM_STAGES;
  await expect(scmCaption(page).locator('.tour-step')).toHaveText(`Condensed milk line · stage 17 (1 of 6) · ${first?.name}`);
  await expect(scmCaption(page).locator('.tour-line').first()).toHaveText(first?.tourCaption[0] ?? '');
  await expectLanded(page, 17);
  await expect(page.getByTestId('tour-caption')).toBeHidden();
  await expect(page.getByTestId('tour-caption-yogurt')).toBeHidden();
  await expect(scmCaption(page).locator('.tour-step')).toHaveText(`Condensed milk line · stage 18 (2 of 6) · ${second?.name}`, { timeout: 30_000 });
  await expectLanded(page, 18);
  await page.getByTestId('tour-stop-scm').click();
  await expect(scmCaption(page)).toBeHidden();
  await expect(scmButton(page)).toHaveAttribute('aria-pressed', 'false');
});

test('one tour runs at a time: the yogurt line\'s ends the condensed milk line\'s, and the other way round', async ({ page }) => {
  test.setTimeout(180_000);
  await withoutGuide(page);
  await page.goto('/?plant');
  await waitForClock(page);
  const yogurtCaption = page.getByTestId('tour-caption-yogurt');
  await scmButton(page).click();
  await expect(scmCaption(page)).toBeVisible();
  await page.getByTestId('tour-yogurt').click();
  await expect(yogurtCaption).toBeVisible();
  await expect(scmCaption(page)).toBeHidden();
  await expect(scmButton(page)).toHaveAttribute('aria-pressed', 'false');
  await scmButton(page).click();
  await expect(scmCaption(page)).toBeVisible();
  await expect(yogurtCaption).toBeHidden();
  await page.getByTestId('tour-stop-scm').click();
  await expect(scmCaption(page)).toBeHidden();
  await page.keyboard.press('Escape');
  await expectOverview(page);
});

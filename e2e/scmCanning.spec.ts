import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { railButton, sceneCall, showOnRail, waitForClock, waitForScene } from './helpers';

// The canning hall in 3D (phase 32), on the live sim: at ×1 the cans ride through the sterilizer, the Elmar filler, the
// Angelus seamer and the checkweigher to the tray packer at the sim's rate, stand still while it is paused, and a light
// can is pushed off the belt into the reject bin. What each part does is the unit tests' (tests/scene/scmMotion.test.ts).
//
// On software GL a frame takes a few hundred ms on a busy machine, so nothing waits on wall-clock time: a recorder in the
// page notes the machines' state on every frame, and the checks read what it saw.

interface Seen {
  timeS: number;
  fed: number;
  filling: number;
  seaming: number;
  cansInTray: number;
  pushes: number;
}

/** Starts noting, on every frame, the canning line's machines as the ?debug hook reports them. */
async function recordCans(page: Page): Promise<() => Promise<Seen[]>> {
  await page.evaluate(() => {
    type Scene = { equipmentState(id: string): Record<string, unknown> | null };
    const seen: Seen[] = [];
    Object.assign(window, { cansSeen: seen });
    const tick = (): void => {
      const scene = (window as unknown as { __scene?: Scene }).__scene;
      const read = (id: string, key: string): number => Number(scene?.equipmentState(id)?.[key]);
      seen.push({
        timeS: Number(document.querySelector('[data-testid="sim-clock"]')?.getAttribute('data-time-s')),
        fed: read('scm-can-conveyors', 'fed'),
        filling: read('scm-filler', 'filling'),
        seaming: read('scm-seamer', 'seaming'),
        cansInTray: read('scm-tray-packer', 'cansInTray'),
        pushes: read('scm-checkweigher', 'pushes'),
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  return () => page.evaluate(() => (window as unknown as { cansSeen: Seen[] }).cansSeen);
}

async function openCanning(page: Page): Promise<void> {
  await page.goto('/?debug');
  await waitForClock(page);
  await waitForScene(page);
  await showOnRail(page, 21);
  await railButton(page, 21).click();
  await expect(railButton(page, 21)).toHaveAttribute('aria-current', 'true');
}

test('at ×1 the cans ride from the depalletizer to the trays at the sim\'s 3.5 a second, and stand still while paused', async ({ page }) => {
  test.setTimeout(180_000);
  await openCanning(page);
  await page.getByTestId('speed-1').click();
  const seen = await recordCans(page);
  // A tray takes 24 cans, some 7 s of them; counted on the sim's clock, not the wall's.
  await expect
    .poll(async () => {
      const frames = await seen();
      return frames.length > 1 ? (frames.at(-1)?.fed ?? 0) - (frames[0]?.fed ?? 0) : 0;
    }, { message: '26 cans fed at ×1', timeout: 120_000, intervals: [500] })
    .toBeGreaterThanOrEqual(26);
  const frames = await seen();
  const first = frames[0] as Seen;
  const last = frames.at(-1) as Seen;
  // The clock on screen moves a few times a second, so its reading may lag the cans by a step at either end.
  expect((last.fed - first.fed) / (last.timeS - first.timeS), 'cans a sim second').toBeGreaterThan(3);
  expect((last.fed - first.fed) / (last.timeS - first.timeS), 'cans a sim second').toBeLessThan(4);
  expect(frames.some((frame) => frame.filling >= 6), 'cans under the Elmar\'s pistons').toBe(true);
  expect(frames.some((frame) => frame.seaming >= 1), 'cans under the Angelus\'s rolls').toBe(true);
  expect(new Set(frames.map((frame) => frame.cansInTray)).size, 'the packer fills its tray').toBeGreaterThan(3);
  expect(await sceneCall(page, 'equipmentState', 'scm-filler')).toMatchObject({ running: true, dismantled: false, cansPerS: 3.5 });
  expect(await sceneCall(page, 'equipmentState', 'scm-seamer')).toMatchObject({ running: true, stackLight: 'ok' });
  // The filler's and the seamer's labels, and the batch on the cans.
  await expect(page.locator('.equipment-label[data-equipment="scm-filler"] .equipment-name')).toHaveText('Elmar piston filler');
  await expect(page.locator('.equipment-label[data-equipment="scm-seamer"] .equipment-name')).toHaveText('Angelus seamer');
  await expect(page.locator('.equipment-label[data-equipment="scm-cans"] .equipment-value')).toHaveText(/^SCM-008-1 · [\d,]+ cans$/);

  await page.getByTestId('pause').click();
  await expect(page.getByTestId('pause')).toHaveAttribute('aria-pressed', 'true');
  const paused = Number((await sceneCall(page, 'equipmentState', 'scm-can-conveyors'))?.fed);
  await page.waitForTimeout(1_000);
  expect(Number((await sceneCall(page, 'equipmentState', 'scm-can-conveyors'))?.fed)).toBe(paused);
});

test('a can the Elmar filled short is pushed off the belt into the reject bin, and the panel counts it', async ({ page }) => {
  test.setTimeout(180_000);
  await openCanning(page);
  const seen = await recordCans(page);
  // One can in 2,000 comes out light (H143): at ×1,000 about one every 0.6 s of real time.
  await page.getByTestId('speed-1000').click();
  await expect
    .poll(async () => (await seen()).at(-1)?.pushes ?? 0, { message: 'a light can pushed off', timeout: 120_000, intervals: [1_000] })
    .toBeGreaterThan(0);
  const words = (await page.locator('#panel [data-state-key="scmRejects"] dd').textContent()) ?? '';
  const [, light] = /^Light ([\d,]+) · heavy 0 · held for their seams 0$/.exec(words) ?? [];
  expect(Number((light ?? '').replace(/,/g, '')), words).toBeGreaterThan(0);
});

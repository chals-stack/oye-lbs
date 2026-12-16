import {expect, test, type Page} from '@playwright/test';

async function view(page: Page) {
  return page.locator('canvas[data-ready="1"]').evaluate(canvas => ({
    nx: Number((canvas as HTMLCanvasElement).dataset.playerNx),
    ny: Number((canvas as HTMLCanvasElement).dataset.playerNy),
    clear: (canvas as HTMLCanvasElement).dataset.cameraClear,
  }));
}

test('portrait third person keeps the player centered and unobstructed', async ({browser}) => {
  test.setTimeout(90000);
  const context = await browser.newContext({viewport: {width: 460, height: 1000}, locale: 'fr-FR'});
  const page = await context.newPage();
  await page.goto('/');
  const canvas = page.locator('canvas[data-ready="1"]');
  await expect(canvas).toBeVisible({timeout: 20000});
  await expect(canvas).toHaveAttribute('data-zone', 'facade');
  const atSpawn = await view(page);
  expect(Math.abs(atSpawn.nx)).toBeLessThan(0.18);
  expect(atSpawn.ny).toBeLessThan(0.05);
  expect(atSpawn.ny).toBeGreaterThan(-0.45);
  expect(atSpawn.clear).toBe('1');
  await page.screenshot({path: 'test-results/camera-portrait-spawn.png'});
  for (const key of ['ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
    await page.keyboard.down(key);
    await page.waitForTimeout(350);
    await page.keyboard.up(key);
    await page.waitForTimeout(200);
    const pose = await view(page);
    expect(Math.abs(pose.nx), key).toBeLessThan(0.18);
    expect(pose.ny, key).toBeLessThan(0.08);
    expect(pose.ny, key).toBeGreaterThan(-0.5);
    expect(pose.clear, key).toBe('1');
  }
  await page.screenshot({path: 'test-results/camera-portrait-moved.png'});
  await context.close();
});

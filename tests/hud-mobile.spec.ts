import {expect, test} from '@playwright/test';

test('phone HUD stays out of the way and does not overlap', async ({browser}) => {
  test.setTimeout(90000);
  const context = await browser.newContext({viewport: {width: 460, height: 900}, isMobile: true, hasTouch: true, locale: 'fr-FR'});
  const page = await context.newPage();
  await page.goto('/?lome=17:30');
  await expect(page.locator('canvas[data-ready="1"]')).toBeVisible({timeout: 20000});
  await expect(page.getByRole('button', {name: 'Menu'})).toBeVisible();
  const boxes = await page.locator('[data-hud-item]').evaluateAll(nodes => nodes
    .filter(node => node instanceof HTMLElement && node.offsetParent !== null)
    .map(node => {
      const box = node.getBoundingClientRect();
      return {x: box.x, y: box.y, width: box.width, height: box.height};
    }));
  expect(boxes.length).toBeGreaterThan(4);
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];
      const separated = a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1;
      expect(separated, `HUD overlap ${i} ${j}`).toBe(true);
    }
  }
  const view = page.viewportSize()!;
  const clear = {x: view.width * 0.12, y: view.height * 0.2, width: view.width * 0.76, height: view.height * 0.46};
  for (const box of boxes) {
    const hits = box.x < clear.x + clear.width && box.x + box.width > clear.x && box.y < clear.y + clear.height && box.y + box.height > clear.y;
    expect(hits, 'HUD covers the play area').toBe(false);
  }
  const covered = boxes.reduce((sum, box) => sum + box.width * box.height, 0);
  expect(covered / (view.width * view.height)).toBeLessThan(0.34);
  await page.screenshot({path: 'test-results/hud-phone-after.png'});
  await page.getByRole('button', {name: 'Menu'}).tap();
  await expect(page.getByRole('button', {name: 'Paramètres'})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Accélérer l’heure'})).toBeVisible();
  await page.getByRole('button', {name: 'Fermer le menu'}).tap();
  await expect(page.getByRole('button', {name: 'Paramètres'})).toBeHidden();
  await context.close();
});

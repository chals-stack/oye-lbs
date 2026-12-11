import {expect, test} from '@playwright/test';

test('the direct mini-games route recovers existing progress without WebGL', async ({page}) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...args: unknown[]) {
      if (type.includes('webgl')) return null;
      return Reflect.apply(getContext, this, [type, ...args]);
    } as typeof getContext;
    localStorage.setItem('oye.tickets', '6');
    localStorage.setItem('oye.stamps', '["memory","memory","hub","ride"]');
  });
  await page.goto('/jeux');
  await expect(page.getByRole('heading', {name: /À toi de jouer/})).toBeVisible();
  await expect(page.getByText(/6 tickets/)).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Carnet des défis · 2/4'})).toBeVisible();
  await page.getByRole('button', {name: /Mémoire des fêtes/}).click();
  await expect(page.getByRole('heading', {name: 'Mémoire des fêtes'})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Carte cachée'})).toHaveCount(16);
});

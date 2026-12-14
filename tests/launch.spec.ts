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
  await page.getByRole('button', {name: 'Jouer', exact: true}).click();
  await expect(page.getByRole('button', {name: 'Carte cachée'})).toHaveCount(16, {timeout: 5000});
});

test('a shared game opens directly and back returns to the arcade with the saved record', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('oye.arcade-progress', JSON.stringify({
      version: 1, tickets: 2, stamps: ['memory'], bestScores: {memory: 2250, hub: 999},
    }));
  });
  await page.goto('/jeux?jeu=memory');
  await expect(page.getByRole('heading', {name: 'Mémoire des fêtes'})).toBeVisible();
  await page.getByRole('button', {name: '← Arcade', exact: true}).click();
  await expect(page.getByRole('heading', {name: /À toi de jouer/})).toBeVisible();
  await expect(page).toHaveURL(/\/jeux$/);
  await expect(page.getByRole('button', {name: /Mémoire des fêtes/})).toContainText(/Record · 2\s?250 pts/);
});

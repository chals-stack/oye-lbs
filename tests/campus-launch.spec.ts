import {expect, test} from '@playwright/test';

test('campus keeps the games and Arena available when WebGL is disabled', async ({page}) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, contextId: string, options?: unknown) {
      if (contextId.startsWith('webgl') || contextId === 'experimental-webgl') return null;
      return Reflect.apply(getContext, this, [contextId, options]);
    } as typeof getContext;
  });
  await page.goto('/');
  await expect(page.getByRole('heading', {name: 'Le campus en mode léger'})).toBeVisible();
  await expect(page.getByRole('link', {name: 'Oye Arena'})).toHaveAttribute('href', '/esport');
  await expect(page.getByRole('link', {name: 'Tous les mini-jeux'})).toHaveAttribute('href', '/jeux');
  const memory = page.getByRole('button', {name: 'Mémoire des fêtes'});
  await memory.click();
  await expect(page.getByRole('heading', {name: 'Mémoire des fêtes'})).toBeVisible();
  await page.getByRole('button', {name: 'Jouer', exact: true}).click();
  await expect(page.getByRole('button', {name: 'Carte cachée'})).toHaveCount(16, {timeout: 5000});
  await page.keyboard.press('Escape');
  await expect(memory).toBeFocused();
});

test('campus restores a completed mission checkpoint and handles context loss', async ({page}) => {
  test.setTimeout(90000);
  await page.goto('/');
  await page.getByRole('button', {name: /Me guider vers l’objectif/}).click();
  await page.getByRole('button', {name: /Lire le briefing/}).click({timeout: 30000});
  await expect(page.locator('[data-gifts]')).toHaveText('🎁 1 / 4');
  await expect(page.getByText(/Mission · étape 2/)).toBeVisible();
  await page.reload();
  await expect(page.locator('[data-gifts]')).toHaveText('🎁 1 / 4');
  await expect(page.getByRole('heading', {name: 'Rayon Finance'})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Bibliothèque'})).toHaveAttribute('aria-current', 'page');
  await page.locator('canvas[data-engine]').dispatchEvent('webglcontextlost');
  await expect(page.getByRole('heading', {name: 'Le campus en mode léger'})).toBeVisible();
});

test('the campus plan shows position and objective, visits a room and starts or cancels a route', async ({page}) => {
  await page.goto('/');
  const planButton = page.getByRole('button', {name: /Plan du campus/});
  await expect(page.getByRole('complementary', {name: 'Aide de départ'})).toBeVisible();
  await planButton.click();
  const plan = page.getByRole('dialog', {name: 'Plan du campus'});
  await expect(plan).toBeVisible();
  await expect(plan.getByRole('button', {name: 'Visiter Façade LBS'})).toHaveAttribute('aria-current', 'location');
  await expect(plan.getByText('Objectif · Façade LBS')).toBeVisible();
  await plan.getByRole('button', {name: 'Visiter Préau'}).click();
  await expect(plan).not.toBeVisible();
  await expect(page.getByRole('button', {name: 'Préau', exact: true})).toHaveAttribute('aria-current', 'page');
  await planButton.click();
  await plan.getByRole('button', {name: 'Rejoindre l’objectif'}).click();
  const cancelGuide = page.getByRole('button', {name: 'Annuler le guidage'});
  await expect(cancelGuide).toBeVisible();
  await cancelGuide.click();
  await expect(page.getByRole('button', {name: /Me guider vers l’objectif/})).toBeVisible();
  await page.reload();
  await expect(planButton).toBeVisible();
  await expect(page.getByRole('complementary', {name: 'Aide de départ'})).toHaveCount(0);
});

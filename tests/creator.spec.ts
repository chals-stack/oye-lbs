import {expect, test} from '@playwright/test';

test('the avatar creator keeps the hat and a snowball round reaches its result', async ({page}) => {
  test.setTimeout(70000);
  await page.goto('/');
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.getByRole('button', {name: 'Paramètres'}).click();
  await page.getByRole('button', {name: 'Béret'}).click();
  await expect(page.getByRole('button', {name: 'Béret'})).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', {name: 'Retour au campus'}).click();
  await page.reload();
  await expect(page.locator('canvas').first()).toBeVisible();
  await page.getByRole('button', {name: 'Paramètres'}).click();
  await expect(page.getByRole('button', {name: 'Béret'})).toHaveAttribute('aria-pressed', 'true');
  await page.getByLabel('Volume de la musique').fill('0.4');
  await page.getByRole('button', {name: 'Retour au campus'}).click();
  await page.reload();
  await page.getByRole('button', {name: 'Paramètres'}).click();
  await expect(page.getByLabel('Volume de la musique')).toHaveValue('0.4');
  await page.keyboard.press('Escape');

  await page.getByRole('button', {name: /Mini-jeux/}).click();
  await page.getByRole('button', {name: /Bataille de boules/}).click();
  await expect(page.getByRole('heading', {name: 'Bataille de boules'})).toBeVisible();
  await expect(page.getByText('Touche 6 cibles avec des boules de neige.').first()).toBeVisible();
  await page.getByRole('button', {name: 'Jouer', exact: true}).click();
  await expect(page.getByRole('status', {name: 'Le jeu commence'})).toBeVisible();
  await page.getByRole('button', {name: 'Cloche'}).first().click({force: true, timeout: 8000});
  await expect(page.getByRole('region', {name: 'Résultat'})).toBeVisible({timeout: 20000});
  await expect(page.getByRole('region', {name: 'Résultat'})).toContainText('/');
});

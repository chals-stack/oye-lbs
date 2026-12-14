import {expect, test} from '@playwright/test';

const routes = ['/robots.txt', '/sitemap.xml', '/manifest.webmanifest', '/icon.png', '/apple-icon.png', '/og/fr', '/og/en', '/brand/oye-logo.png'];

test('sharing files, security headers and both locales are published', async ({request, page}) => {
  for (const path of routes) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
  }
  const og = await request.get('/og/fr');
  expect(og.headers()['content-type']).toContain('image/png');
  const home = await request.get('/');
  const html = await home.text();
  expect(html).toContain('https://oye-lbs.vercel.app');
  expect(html).toContain('property="og:image"');
  expect(html).toContain('name="twitter:card"');
  expect(html).toMatch(/hrefLang="en"|hreflang="en"/);
  expect(html).toContain('rel="canonical"');
  expect(home.headers()['content-security-policy']).toContain("default-src 'self'");
  expect(home.headers()['x-content-type-options']).toBe('nosniff');
  expect(home.headers()['x-frame-options']).toBe('DENY');

  await page.goto('/introuvable');
  await expect(page.getByRole('heading', {name: 'Cette page est introuvable'})).toBeVisible();
  await page.getByRole('button', {name: 'English'}).click();
  await expect(page.getByRole('heading', {name: 'This page cannot be found'})).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('english campus and a ticket purchase', async ({browser}) => {
  const context = await browser.newContext({locale: 'en-US', viewport: {width: 1280, height: 800}});
  const page = await context.newPage();
  await page.addInitScript(() => {
    localStorage.setItem('oye.arcade-progress', JSON.stringify({version: 1, tickets: 6, stamps: [], bestScores: {}}));
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('button', {name: 'Settings'})).toBeVisible();
  await page.screenshot({path: 'test-results/oye-campus-desktop-en.png'});
  await page.getByRole('button', {name: 'Settings'}).click();
  await expect(page.getByText('6 tickets')).toBeVisible();
  await page.getByRole('button', {name: 'Unlock Glasses, 3 tickets'}).click();
  await expect(page.getByRole('button', {name: 'Equip Glasses'})).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', {name: 'Back to campus'}).click();
  await page.getByRole('button', {name: 'Français'}).click();
  await expect(page.getByRole('button', {name: 'Paramètres'})).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', {name: 'Paramètres'})).toBeVisible();
  await context.close();
});

test('mobile french and english layouts', async ({browser}) => {
  for (const [locale, shot] of [['fr-FR', 'oye-campus-mobile-fr.png'], ['en-US', 'oye-campus-mobile-en.png']] as const) {
    const context = await browser.newContext({locale, viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('canvas[data-engine]')).toBeVisible();
    const plan = page.getByRole('button', {name: /Plan du campus|Campus map/});
    const gifts = page.locator('[data-hud="chip"]').getByText(/🎁 0 \/ 4/);
    await expect(plan).toBeVisible();
    await expect(gifts).toBeVisible();
    const planBox = await plan.boundingBox();
    const giftBox = await gifts.boundingBox();
    expect(planBox && giftBox && (planBox.y + planBox.height < giftBox.y || giftBox.y + giftBox.height < planBox.y || planBox.x + planBox.width < giftBox.x || giftBox.x + giftBox.width < planBox.x)).toBe(true);
    await page.screenshot({path: `test-results/${shot}`, fullPage: false});
    await context.close();
  }
});

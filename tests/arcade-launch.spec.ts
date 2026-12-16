import {test, expect} from '@playwright/test';
import {hasMove, makeBoard, matches, SIZE, swap} from '../app/minigames/match-board';

test('match-3 starts with an available move and no automatic match', () => {
  for (let index = 0; index < 32; index++) {
    const board = makeBoard();
    expect(board).toHaveLength(SIZE * SIZE);
    expect(matches(board).size).toBe(0);
    expect(hasMove(board)).toBe(true);
  }
  const seeded = Array.from({length: SIZE * SIZE}, (_, i) => ({type: (i % SIZE + Math.floor(i / SIZE) * 2) % 5}));
  seeded[1] = {type: 0};
  seeded[SIZE + 2] = {type: 0};
  expect(matches(seeded).size).toBe(0);
  expect(matches(swap(seeded, 2, SIZE + 2)).size).toBeGreaterThanOrEqual(3);
});

test('memory awards two tickets and one persistent stamp after all eight pairs', async ({page}) => {
  await page.addInitScript(() => {Math.random = () => .999999;});
  await page.goto('/jeux');
  await page.clock.install();
  await page.getByRole('button', {name: /Mémoire des fêtes/}).click();
  await page.getByRole('button', {name: 'Jouer', exact: true}).click();
  await page.clock.runFor(2100);
  await expect(page.getByRole('button', {name: 'Carte cachée'})).toHaveCount(16);
  // Fisher–Yates keeps the two lists in place with this deterministic random source.
  for (let index = 0; index < 8; index++) {
    const buttons = page.locator('.memory-board button');
    await buttons.nth(index).click();
    await buttons.nth(index + 8).click();
    await page.clock.runFor(400);
    await expect(buttons.nth(index)).toHaveClass('is-matched');
  }
  await expect(page.getByRole('heading', {name: 'Tout est retrouvé !'})).toBeVisible();
  await page.getByRole('button', {name: 'Retour', exact: true}).click();
  await expect(page.getByText('2 tickets', {exact: false})).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Carnet des défis · 1/4'})).toBeVisible();
  await expect(page.getByText('Maîtrise de l’arcade · 3/18 étoiles')).toBeVisible();
  await page.reload();
  await expect(page.getByText('2 tickets', {exact: false})).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Carnet des défis · 1/4'})).toBeVisible();
});

test('snowball counts one hit per target tap and misses outside the target',async({page})=>{
  await page.goto('/jeux');
  await page.getByRole('button',{name:/Bataille de boules/}).click();
  await page.getByRole('button',{name:'Jouer',exact:true}).click();
  await expect(page.locator('.snow-field')).toBeVisible({timeout:6000});
  await page.locator('.snow-field').click({position:{x:30,y:400}});
  await expect(page.getByText('0/6')).toBeVisible();
  await page.waitForTimeout(200);
  await page.locator('.snow-target').first().dispatchEvent('pointerdown');
  await page.locator('.snow-target').first().dispatchEvent('click');
  await expect(page.getByText('1/6')).toBeVisible();
});
test('a partial mini-game record keeps its star without awarding tickets',async({page})=>{
  await page.goto('/jeux');
  await page.clock.install();
  await page.getByRole('button',{name:/Bataille de boules/}).click();
  await page.getByRole('button',{name:'Jouer',exact:true}).click();
  await page.clock.runFor(2100);
  await page.locator('.snow-target').first().dispatchEvent('pointerdown');
  await page.locator('.snow-target').first().dispatchEvent('click');
  await page.clock.runFor(13000);
  await expect(page.getByRole('region',{name:'Résultat'})).toBeVisible();
  await expect(page.getByText('Précision · 100 %')).toBeVisible();
  await page.getByRole('button',{name:'← Arcade'}).click();
  await expect(page.getByText('Maîtrise de l’arcade · 1/18 étoiles')).toBeVisible();
  await expect(page.getByText('0 tickets',{exact:false})).toBeVisible();
  await page.reload();
  await expect(page.getByText('Maîtrise de l’arcade · 1/18 étoiles')).toBeVisible();
});

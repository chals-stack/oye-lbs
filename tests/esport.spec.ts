import {expect, test} from '@playwright/test';
import {advance, encode, FINISH, gates, newRun, replay, type Input} from '../app/esport/sprint';

test('sprint replay reproduces a clean boosted run and rejects invalid inputs', () => {
  const run = newRun();
  const inputs: Input[] = [];
  while (run.position < FINISH) {
    const gate = gates[run.gate];
    const command = gate && run.lane !== gate.boost
      ? run.lane < gate.boost ? 2 : 1
      : run.energy && !run.boost ? 3 : undefined;
    if (command) inputs.push([run.tick, command]);
    advance(run, command);
  }
  const trace = encode(inputs);
  expect(run.hits).toBe(0);
  expect(run.splits).toHaveLength(3);
  expect(replay(trace)).toMatchObject({ticks: run.tick, hits: 0});
  expect(replay(trace)?.frames.at(-1)).toMatchObject({position: FINISH, lane: run.lane});
  expect(replay('01.02')).toBeNull();
  expect(replay(trace + '.zzz3')).toBeNull();
});

test('complete a sprint, persist it, then open the challenge on another device', async ({page, browser}) => {
  await page.goto('/');
  await page.getByRole('link', {name: 'E-sport'}).click();
  await expect(page.getByRole('heading', {name: 'Sprint de Lomé'})).toBeVisible();
  await page.screenshot({path: 'test-results/oye-arena-desktop.png'});
  await page.clock.install();
  await page.getByLabel('Pseudo').fill('Pilote LBS');
  await page.getByRole('button', {name: 'Prendre le départ'}).click();
  await page.clock.runFor(3200);
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowLeft');
  await page.clock.runFor(55000);
  await expect(page.getByRole('heading', {name: 'Arrivée'})).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('value', '100');
  await expect(page.getByText('Pilote LBS', {exact: true})).toBeVisible();
  await page.reload();
  await page.getByRole('button', {name: 'Partager mon défi'}).click();
  const link = await page.getByRole('textbox', {name: 'Lien du défi'}).inputValue();

  const mobile = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  try {
    const opponent = await mobile.newPage();
    await opponent.goto(link);
    await expect(opponent.getByRole('heading', {name: 'Défi de Pilote LBS'})).toBeVisible();
    await expect(opponent.getByText(/Défi reçu ·/)).toBeVisible();
    expect(await opponent.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await opponent.screenshot({path: 'test-results/oye-arena-mobile.png'});
    await opponent.clock.install();
    await opponent.getByRole('button', {name: 'Prendre le départ'}).tap();
    await opponent.clock.runFor(3200);
    await expect(opponent.locator('.arena-ghost')).toBeVisible();
    await opponent.getByRole('button', {name: 'Voie de droite'}).tap();
    await opponent.clock.runFor(100);
    await expect(opponent.locator('.arena-bike').last()).toHaveAttribute('style', 'left: 74%;');
    await opponent.screenshot({path: 'test-results/oye-arena-sprint.png'});
  } finally {
    await mobile.close();
  }
});

test('pass the grid to a second pilot and export one best local result per pseudo', async ({page}) => {
  await page.goto('/esport');
  await page.clock.install();
  await page.getByLabel('Pseudo').fill('Mina');
  await page.getByRole('button', {name: 'Prendre le départ'}).click();
  await page.clock.runFor(55000);
  await expect(page.getByRole('heading', {name: 'Arrivée'})).toBeVisible();
  await page.getByRole('button', {name: 'Rejouer'}).click();
  await page.clock.runFor(3200);
  await page.keyboard.press('Space');
  await page.clock.runFor(52000);
  await expect(page.getByRole('heading', {name: 'Arrivée'})).toBeVisible();
  await expect(page.locator('.arena-board li')).toHaveCount(1);
  await page.getByRole('button', {name: 'Changer de pilote'}).click();
  await expect(page.getByLabel('Pseudo')).toBeFocused();
  await expect(page.getByLabel('Pseudo')).toHaveValue('');
  await page.getByLabel('Pseudo').fill('Kossi');
  await expect(page.getByRole('button', {name: 'Partager mon défi'})).toHaveCount(0);
  await page.getByRole('button', {name: 'Prendre le départ'}).click();
  await page.clock.runFor(55000);
  await expect(page.locator('.arena-board li')).toHaveCount(2);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', {name: 'Exporter le classement'}).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('oye-arena-classement.csv');
  await page.reload();
  await expect(page.getByLabel('Pseudo')).toHaveValue('Kossi');
  await expect(page.locator('.arena-board li')).toHaveCount(2);
});

test('tournament limits attempts, keeps results separate and locks the final podium', async ({page}) => {
  await page.goto('/esport');
  await page.clock.install();
  await page.getByRole('button', {name: 'Tournoi local', exact: true}).click();
  await page.getByLabel('Nom du tournoi').fill('Coupe LBS');
  await page.getByRole('button', {name: 'Créer le tournoi'}).click();
  await expect(page.getByRole('button', {name: 'Prendre le départ'})).toBeDisabled();
  await page.getByLabel('Pseudo').fill('Mina');
  await page.getByRole('button', {name: 'Prendre le départ'}).click();
  await page.clock.runFor(55000);
  await expect(page.getByRole('heading', {name: 'Arrivée'})).toBeVisible();
  await page.getByRole('button', {name: 'Rejouer'}).click();
  await page.clock.runFor(55000);
  await expect(page.getByRole('button', {name: 'Rejouer'})).toBeDisabled();
  await page.getByRole('button', {name: 'Changer de pilote'}).click();
  await page.getByLabel('Pseudo').fill('mina');
  await expect(page.getByRole('button', {name: 'Prendre le départ'})).toBeDisabled();
  await expect(page.locator('.arena-board li')).toHaveCount(1);
  await page.getByRole('button', {name: 'Clore le tournoi'}).click();
  await page.getByRole('button', {name: 'Confirmer la clôture'}).click();
  await expect(page.getByRole('heading', {name: 'Podium final'})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Prendre le départ'})).toHaveCount(0);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', {name: 'Exporter le classement'}).click();
  expect((await downloadPromise).suggestedFilename()).toBe('oye-arena-tournoi.csv');
  await page.reload();
  await expect(page.getByRole('button', {name: 'Course libre'})).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.arena-board li')).toHaveCount(0);
  await page.getByRole('button', {name: 'Tournoi local', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Podium final'})).toBeVisible();
  await expect(page.locator('.arena-board li')).toHaveCount(1);
});

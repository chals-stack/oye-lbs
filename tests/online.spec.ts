import {spawn, type ChildProcess} from 'node:child_process';
import {expect, test} from '@playwright/test';
import {Room} from '../realtime/room';

const look = {color: '#ce4b48', skin: '#71442e', hair: 'afro' as const, accessory: 'none' as const, hairColor: '#241815', bottom: '#243044', hat: 'santa'};

test('the room rejects an impossible score and a teleport', () => {
  const room = new Room('TEST');
  expect(room.join('a', 'Awa', look, 0).ok).toBe(true);
  expect(room.handle('a', {type: 'score', game: 'match', score: 999999}, 1000).reject).toBe('score');
  expect(room.handle('a', {type: 'score', game: 'match', score: 2400}, 1000).broadcast).toMatchObject({type: 'score', score: 2400});
  expect(room.handle('a', {type: 'score', game: 'match', score: 2500}, 2000).reject).toBe('rate');
  expect(room.handle('a', {type: 'move', x: 40, z: 0, rot: 0}, 3000).reject).toBe('bounds');
  expect(room.handle('a', {type: 'chat', text: 'bonjour'}, 4000).broadcast).toMatchObject({text: 'bonjour'});
});

test('workers.dev sockets address one PartyServer room', async () => {
  const {realtimeSocketUrl} = await import('../app/online/socket-url');
  expect(realtimeSocketUrl('ws://127.0.0.1:8787', 'AB12')).toBe('ws://127.0.0.1:8787');
  expect(realtimeSocketUrl('wss://oye-realtime.example.workers.dev/', 'ab12')).toBe('wss://oye-realtime.example.workers.dev/parties/main/AB12');
});

test('profile and config stay optional when the database is not configured', async ({request}) => {
  const config = await request.get('/api/config');
  expect(config.status()).toBe(200);
  expect(await config.json()).toMatchObject({persisted: false});
  const profile = await request.post('/api/profile', {data: {id: 'nope'}});
  expect(await profile.json()).toMatchObject({persisted: false});
});

let child: ChildProcess;
test.beforeAll(async () => {
  child = spawn(process.execPath, ['--experimental-strip-types', 'realtime/dev-server.ts'], {
    env: {...process.env, REALTIME_PORT: '8787'},
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => { if (!settled) reject(new Error('realtime server did not start')); }, 8000);
    child.stdout?.on('data', chunk => {
      if (!settled && String(chunk).includes('listening')) {
        settled = true;
        clearTimeout(timer);
        resolve();
      }
    });
    child.once('exit', code => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(new Error(`realtime server exited ${code}`));
      }
    });
  });
});
test.afterAll(() => child?.kill());

test('two browsers share a room, movement and a chat line', async ({browser}) => {
  test.setTimeout(90000);
  const query = 'realtime=' + encodeURIComponent('ws://127.0.0.1:8787');
  const first = await browser.newContext();
  const second = await browser.newContext();
  const awa = await first.newPage();
  const kossi = await second.newPage();
  await awa.goto('/?' + query);
  await expect(awa.locator('canvas[data-ready="1"]')).toBeVisible({timeout:20000});
  await awa.getByRole('button', {name: 'En ligne'}).click();
  await awa.getByLabel('Pseudo en ligne').fill('Awa');
  await awa.getByRole('button', {name: 'Créer un salon'}).click();
  await expect(awa.getByTestId('room-code')).toBeVisible();
  const code = (await awa.getByTestId('room-code').innerText()).trim();
  await kossi.goto(`/?${query}&room=${code}`);
  await expect(kossi.locator('canvas[data-ready="1"]')).toBeVisible({timeout:20000});
  await kossi.getByRole('button', {name: 'En ligne'}).click();
  await kossi.getByLabel('Pseudo en ligne').fill('Kossi');
  await kossi.getByRole('button', {name: 'Rejoindre'}).click();
  await expect(awa.getByTestId('online-peers')).toContainText('Kossi');
  await expect(kossi.getByTestId('online-peers')).toContainText('Awa');
  const awaOnKossi = kossi.locator('[data-testid="online-peers"] li', {hasText: 'Awa'});
  const before = `${await awaOnKossi.getAttribute('data-x')},${await awaOnKossi.getAttribute('data-z')}`;
  await awa.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); });
  await awa.keyboard.down('ArrowRight');
  await awa.waitForTimeout(800);
  await awa.keyboard.up('ArrowRight');
  await expect.poll(async () => `${await awaOnKossi.getAttribute('data-x')},${await awaOnKossi.getAttribute('data-z')}`).not.toBe(before);
  await awa.getByLabel('Message').fill('bonjour');
  await awa.getByRole('button', {name: 'Envoyer'}).click();
  await expect(kossi.getByText('bonjour')).toBeVisible();
  await awa.screenshot({path: 'test-results/oye-online-room.png'});
  await first.close();
  await second.close();
});

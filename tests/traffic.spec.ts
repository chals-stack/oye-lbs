import {expect, test} from '@playwright/test';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {lanes, rightHandBias, roadPieces, sampleLane, vehicleTouchesBuilding, vehicleTouchesCampus} from '../app/road-graph';
import {createTraffic} from '../app/traffic';

const root = process.cwd();

function sourceFiles(dir: string): string[] {
  const found: string[] = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.next' || name === 'test-results') continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) found.push(...sourceFiles(path));
    else if (/\.(ts|tsx|mjs|js)$/.test(name)) found.push(path);
  }
  return found;
}

test('the forecourt shift, the painted roads, and the parked jam are gone', () => {
  const sources = sourceFiles(join(root, 'app')).map(path => readFileSync(path, 'utf8')).join('\n');
  expect(sources).not.toContain('packBoulevard');
  expect(sources).not.toMatch(/LOME_SHIFT_X\s*=/);
  expect(sources).not.toContain('[-18, 3.9]');
  expect(sources).not.toContain("box(facade,44,.08,8,'#5b6668'");
});

test('lanes stay out of the campus and follow one-way and right-hand rules', () => {
  expect(lanes.length).toBeGreaterThan(0);
  expect(lanes.some(lane => lane.boulevard && lane.oneway)).toBe(true);
  expect(roadPieces.some(road => road.name === 'Boulevard Jean-Paul II')).toBe(true);
  for (const lane of lanes) {
    if (lane.oneway) {
      expect(lane.direction, 'one-way carriageway was given a reverse lane').toBe(1);
      expect(Math.abs(rightHandBias(lane))).toBeLessThan(0.35);
    } else {
      expect(rightHandBias(lane)).toBeGreaterThan(0.3);
    }
    for (const sample of lane.samples) {
      expect(vehicleTouchesCampus(sample.x, sample.z, sample.rot)).toBe(false);
      expect(vehicleTouchesBuilding(sample.x, sample.z, sample.rot)).toBe(false);
    }
  }
  for (const road of roadPieces) {
    for (const point of road.pts) {
      expect(Math.abs(point[0]) > 20 || Math.abs(point[1]) > 20).toBe(true);
    }
  }
});

test('ten minutes of traffic at 08:00, 12:00 and 17:30 never enters the campus', () => {
  test.setTimeout(180000);
  const hours = [8 * 60, 12 * 60, 17 * 60 + 30];
  for (const minutes of hours) {
    const traffic = createTraffic(false);
    const player = {x: 0, z: 7};
    const along: number[] = [];
    let violations = 0;
    let seen = 0;
    let forecourt = 0;
    for (let step = 0; step < 10 * 60 * 20; step++) {
      const frame = traffic.step(0.05, player, minutes);
      if (minutes === 17 * 60 + 30) expect(frame.jammed).toBe(true);
      seen = Math.max(seen, frame.vehicles.length);
      for (let index = 0; index < frame.vehicles.length; index++) {
        const vehicle = frame.vehicles[index];
        const lane = lanes[vehicle.lane];
        if (!lane || lane.oneway && lane.direction !== 1) {
          violations++;
          continue;
        }
        const pose = sampleLane(lane, vehicle.s);
        if (Math.hypot(pose.x - vehicle.x, pose.z - vehicle.z) > 0.05) violations++;
        const turn = Math.atan2(Math.sin(pose.rot - vehicle.rot), Math.cos(pose.rot - vehicle.rot));
        if (Math.abs(turn) > 0.05) violations++;
        if (vehicleTouchesCampus(vehicle.x, vehicle.z, vehicle.rot)) violations++;
        if (vehicleTouchesBuilding(vehicle.x, vehicle.z, vehicle.rot)) violations++;
        const previous = along[index];
        if (previous !== undefined) {
          const wrapped = vehicle.s < previous - 1 && previous > lane.length * 0.5 && vehicle.s < lane.length * 0.5;
          if (!wrapped && vehicle.s < previous - 0.02) violations++;
        }
        along[index] = vehicle.s;
        if (vehicle.x >= -16 && vehicle.x <= 14 && vehicle.z >= 1.5 && vehicle.z <= 6.5) forecourt++;
      }
      along.length = frame.vehicles.length;
    }
    expect(seen, `no vehicles at minute ${minutes}`).toBeGreaterThan(0);
    expect(violations, `rule violations at minute ${minutes}`).toBe(0);
    expect(forecourt, 'vehicles parked on the forecourt').toBe(0);
  }
});

test('the 17:30 forecourt has no vehicle on the school yard', async ({page}) => {
  test.setTimeout(90000);
  await page.setViewportSize({width: 1280, height: 800});
  await page.goto('/?lome=17:30');
  const canvas = page.locator('canvas[data-ready="1"]');
  await expect(canvas).toBeVisible({timeout: 20000});
  await expect(canvas).toHaveAttribute('data-jam', '1');
  await expect(canvas).toHaveAttribute('data-campus-cars', '0');
  const cars = Number(await canvas.getAttribute('data-cars'));
  expect(cars).toBeGreaterThan(0);
  await page.screenshot({path: 'test-results/forecourt-1730.png', fullPage: true});
});

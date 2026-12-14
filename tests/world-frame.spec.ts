import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {expect, test} from '@playwright/test';

const world = JSON.parse(readFileSync('world/lbs-world.json', 'utf8'));
const roads = JSON.parse(readFileSync('world/geo/local_roads.json', 'utf8'));
const buildings = JSON.parse(readFileSync('world/geo/local_buildings.json', 'utf8'));

function toGame(east: number, north: number) {
  return {x: Math.round(east * 100) / 100, z: Math.round(-north * 100) / 100};
}

function axisBearing(ring: number[][]) {
  let best = 0;
  let dx = 1;
  let dn = 0;
  for (let i = 1; i < ring.length; i++) {
    const ex = ring[i][0] - ring[i - 1][0];
    const nn = ring[i][1] - ring[i - 1][1];
    const len = Math.hypot(ex, nn);
    if (len > best) {
      best = len;
      dx = ex;
      dn = nn;
    }
  }
  let deg = Math.atan2(dx, dn) * 180 / Math.PI;
  deg = ((deg % 180) + 180) % 180;
  if (deg > 90) deg -= 180;
  return deg;
}

test('the generated world matches the builder and the coordinate frame', () => {
  execFileSync('node', ['scripts/build-world.mjs', '--check'], {stdio: 'pipe'});
  execFileSync('node', ['scripts/render-topdown.mjs', '--check'], {stdio: 'pipe'});
  const json = readFileSync('world/lbs-world.json');
  const hash = createHash('sha256').update(json).digest('hex');
  expect(readFileSync('world/lbs-world.sha256', 'utf8').trim()).toBe(hash);
  expect(world.frame.metersPerUnit).toBe(1);
  expect(world.frame.axes).toBe('x=east, z=-north');
  expect(world.attribution).toContain('© OpenStreetMap contributors');
  expect(world.presentation.primaryView).toBe('third-person');
  expect(world.presentation.cityView).toBe('optional');
  expect(world.presentation.roomCap).toBe(8);
});

test('parking is the verified south street and the campus mask stays provisional', () => {
  expect(world.masks.parking.verified).toBe(true);
  expect(world.masks.parking.way).toBe(227967957);
  expect(world.masks.parking.approachWay).toBe(578614282);
  expect(world.vehicleAccess.campus).toBe(false);
  expect(world.vehicleAccess.parkingWay).toBe(227967957);
  expect(world.masks.campus.verified).toBe(false);
  expect(world.entrances.verified).toBe(true);
  expect(world.entrances.pedestrian.facing).toBe('west');
  expect(world.entrances.vehicleGate).toBeNull();
  const street = world.edges.filter((edge: {osmWay: number}) => edge.osmWay === 227967957);
  const approach = world.edges.filter((edge: {osmWay: number}) => edge.osmWay === 578614282);
  const streetNodes = new Set(street.flatMap((edge: {from: string; to: string}) => [edge.from, edge.to]));
  expect(approach.some((edge: {from: string; to: string}) => streetNodes.has(edge.from) || streetNodes.has(edge.to))).toBe(true);
  const south = roads.features.find((feature: {properties: {osm_id: number}}) => feature.properties.osm_id === 227967957);
  const mouth = toGame(south.geometry.coordinates[0][0], south.geometry.coordinates[0][1]);
  const hit = street.some((edge: {polyline: number[][]}) => edge.polyline.some(([x, z]) => Math.hypot(x - mouth.x, z - mouth.z) < 0.05));
  expect(hit).toBe(true);
});

test('the main block keeps its OSM bearing and its distance to the boulevard', () => {
  const source = buildings.features.find((feature: {properties: {osm_id: number}}) => feature.properties.osm_id === 1333673863);
  const built = world.buildings.find((building: {osmId: number}) => building.osmId === 1333673863);
  const bearing = axisBearing(source.geometry.coordinates[0]);
  expect(Math.abs(built.longAxisBearingDeg - bearing)).toBeLessThan(2);
  const way = roads.features.find((feature: {properties: {osm_id: number}}) => feature.properties.osm_id === 578614282);
  const pieces = world.edges.filter((item: {osmWay: number}) => item.osmWay === 578614282).map((item: {polyline: number[][]}) => item.polyline);
  let osm = Infinity;
  let game = Infinity;
  for (const [east, north] of source.geometry.coordinates[0]) {
    const local = toGame(east, north);
    osm = Math.min(osm, distanceToLine(east, north, way.geometry.coordinates));
    game = Math.min(game, Math.min(...pieces.map((polyline: number[][]) => distanceToLine(local.x, local.z, polyline))));
  }
  expect(Math.abs(osm - game)).toBeLessThan(1.5);
  expect(osm).toBeGreaterThan(8);
  expect(osm).toBeLessThan(30);
});

test('lanes stay off the campus, one-way is one direction, and sand is slower', () => {
  const campus = world.masks.campus.polygon as number[][];
  for (const lane of world.lanes as {polyline: number[][]; oneway: boolean; direction: number; osmWay: number}[]) {
    if (lane.oneway) expect(lane.direction).toBe(1);
    for (const [x, z] of lane.polyline) expect(pointInPoly(x, z, campus)).toBe(false);
  }
  const boulevard = world.edges.filter((edge: {name: string | null}) => edge.name === 'Boulevard Jean-Paul II');
  expect(boulevard.length).toBeGreaterThan(0);
  expect(boulevard.every((edge: {surface: string; oneway: boolean}) => edge.surface === 'asphalt' && edge.oneway)).toBe(true);
  const slowestBoulevard = Math.min(...boulevard.map((edge: {speedKmh: number}) => edge.speedKmh));
  const residential = world.edges.filter((edge: {kind: string; polyline: number[][]}) => edge.kind === 'residential' && edge.polyline.some(([x, z]) => Math.hypot(x, z) < 140));
  expect(residential.length).toBeGreaterThan(0);
  for (const edge of residential) {
    expect(edge.surface).toBe('sand');
    expect(edge.speedKmh).toBeLessThan(slowestBoulevard);
    expect(edge.speedKmh / slowestBoulevard).toBeLessThanOrEqual(0.6);
  }
});

function distanceToLine(x: number, z: number, line: number[][]) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const ax = line[i - 1][0];
    const az = line[i - 1][1];
    const bx = line[i][0];
    const bz = line[i][1];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return best;
}

function pointInPoly(x: number, z: number, ring: number[][]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const zi = ring[i][1];
    const xj = ring[j][0];
    const zj = ring[j][1];
    const hit = (zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / ((zj - zi) || 1e-12) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

// OSM local metres -> world/lbs-world.json
// Frame: x = east, z = -north, 1 unit = 1 metre. Origin 6.1636914 N, 1.2347113 E.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const outPath = path.join(root, 'world', 'lbs-world.json');
const hashPath = path.join(root, 'world', 'lbs-world.sha256');
const round = (n) => Math.round(n * 100) / 100;
const keyOf = (p) => `${p.x.toFixed(2)},${p.z.toFixed(2)}`;

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
}

function toGame(east, north) {
  return {x: round(east), z: round(-north)};
}

function fromRing(ring) {
  const pts = ring.map(([east, north]) => toGame(east, north));
  if (pts.length > 1 && keyOf(pts[0]) === keyOf(pts[pts.length - 1])) pts.pop();
  return pts;
}

function polyLength(pts) {
  let length = 0;
  for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  return length;
}

function pointInPoly(p, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];
    const hit = (a.z > p.z) !== (b.z > p.z) && p.x < ((b.x - a.x) * (p.z - a.z)) / ((b.z - a.z) || 1e-12) + a.x;
    if (hit) inside = !inside;
  }
  return inside;
}

function distToSegment(p, a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / len2));
  return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t));
}

function distToPolyline(p, pts) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) best = Math.min(best, distToSegment(p, pts[i - 1], pts[i]));
  return best;
}

function boundary(outside, inside, blocked) {
  let out = outside;
  let inn = inside;
  for (let i = 0; i < 16; i++) {
    const mid = {x: (out.x + inn.x) / 2, z: (out.z + inn.z) / 2};
    if (blocked(mid)) inn = mid;
    else out = mid;
  }
  const point = {x: round(out.x), z: round(out.z)};
  if (!blocked(point)) return point;
  const dx = out.x - inside.x;
  const dz = out.z - inside.z;
  const len = Math.hypot(dx, dz) || 1;
  return {x: round(out.x + dx / len * 0.35), z: round(out.z + dz / len * 0.35)};
}

function clipPolyline(pts, blocked) {
  const pieces = [];
  let current = [];
  const emit = (p) => {
    const point = {x: round(p.x), z: round(p.z)};
    const last = current[current.length - 1];
    if (last && Math.hypot(last.x - point.x, last.z - point.z) < 0.04) return;
    current.push(point);
  };
  const close = () => {
    if (current.length >= 2 && polyLength(current) >= 2) pieces.push(current);
    current = [];
  };
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const steps = Math.max(1, Math.ceil(len / 0.8));
    let prev = a;
    let prevIn = blocked(a);
    if (!prevIn) emit(a);
    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      const point = {x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t};
      const inside = blocked(point);
      if (!prevIn && inside) {
        emit(boundary(prev, point, blocked));
        close();
      } else if (prevIn && !inside) {
        close();
        emit(boundary(point, prev, blocked));
        emit(point);
      } else if (!prevIn && !inside && step === steps) {
        emit(b);
      }
      prev = point;
      prevIn = inside;
    }
  }
  close();
  return pieces;
}

function offsetPolyline(pts, amount) {
  if (amount === 0) return pts.map((p) => ({x: p.x, z: p.z}));
  const leftOf = (a, b) => {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    return {x: -dz / len, z: dx / len};
  };
  return pts.map((point, index) => {
    const prev = pts[Math.max(0, index - 1)];
    const next = pts[Math.min(pts.length - 1, index + 1)];
    const incoming = index === 0 ? leftOf(point, next) : leftOf(prev, point);
    const outgoing = index === pts.length - 1 ? incoming : leftOf(point, next);
    let lx = incoming.x + outgoing.x;
    let lz = incoming.z + outgoing.z;
    const scale = Math.hypot(lx, lz) || 1;
    lx /= scale;
    lz /= scale;
    const dot = incoming.x * lx + incoming.z * lz;
    const miter = dot > 0.35 ? Math.min(1.6, 1 / dot) : 1;
    return {x: round(point.x + lx * amount * miter), z: round(point.z + lz * amount * miter)};
  });
}

function axisBearing(pts) {
  let best = 0;
  let dx = 1;
  let dz = 0;
  for (let i = 1; i < pts.length; i++) {
    const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    if (len > best) {
      best = len;
      dx = pts[i].x - pts[i - 1].x;
      dz = pts[i].z - pts[i - 1].z;
    }
  }
  const north = -dz;
  let deg = Math.atan2(dx, north) * 180 / Math.PI;
  deg = ((deg % 180) + 180) % 180;
  if (deg > 90) deg -= 180;
  return round(deg);
}

function parseSpeed(value) {
  if (value == null) return null;
  const n = parseFloat(String(value));
  return Number.isFinite(n) ? n : null;
}

function dress(tags) {
  const highway = tags.highway || 'road';
  const name = tags.name || null;
  const boulevard = highway === 'secondary' && name === 'Boulevard Jean-Paul II';
  const posted = parseSpeed(tags.maxspeed);
  if (boulevard) {
    return {surface: 'asphalt', speedKmh: posted || 50, surfaceSource: 'osm+charbel'};
  }
  if (highway === 'residential' || tags.surface === 'sand') {
    return {surface: 'sand', speedKmh: 30, surfaceSource: highway === 'residential' ? 'charbel' : 'osm'};
  }
  if (tags.surface === 'asphalt' || tags.surface === 'paved') {
    return {surface: tags.surface === 'paved' ? 'paved' : 'asphalt', speedKmh: posted || 40, surfaceSource: 'osm'};
  }
  if (tags.surface === 'dirt' || tags.surface === 'ground') {
    return {surface: tags.surface, speedKmh: posted || 20, surfaceSource: 'osm'};
  }
  return {surface: 'unknown', speedKmh: posted || 30, surfaceSource: 'unspecified'};
}

function laneWidth(highway, oneway) {
  if (highway === 'secondary') return 3.5;
  if (highway === 'tertiary') return 3.2;
  return oneway ? 5 : 2.5;
}

function featureRing(feature) {
  const geometry = feature.geometry;
  if (!geometry) return null;
  if (geometry.type === 'Polygon') return geometry.coordinates[0];
  return null;
}

const roads = readJson('world/geo/local_roads.json');
const buildingsFc = readJson('world/geo/local_buildings.json');
const poisFc = readJson('world/geo/local_pois.json');
const parkingFc = readJson('world/overrides/parking.geojson');
const groundsFc = readJson('world/overrides/school-grounds.geojson');
const entrances = readJson('world/overrides/entrances.json');
const heights = readJson('world/overrides/buildings-heights.json');

const campusRing = fromRing(featureRing(groundsFc.features[0]));
const parkingFeature = parkingFc.features[0];
const parkingRing = fromRing(featureRing(parkingFeature));
const parkingWay = parkingFeature.properties.way;
const approachWay = parkingFeature.properties.approachWay;

const buildingPolys = [];
for (const feature of buildingsFc.features) {
  const ring = featureRing(feature);
  if (!ring || ring.length < 4) continue;
  const polygon = fromRing(ring);
  if (polygon.length < 3) continue;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const point of polygon) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minZ = Math.min(minZ, point.z);
    maxZ = Math.max(maxZ, point.z);
  }
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  if (Math.hypot(cx, cz) > 250) continue;
  buildingPolys.push({
    osmId: feature.properties.osm_id,
    tags: feature.properties,
    polygon,
    minX, maxX, minZ, maxZ,
  });
}

const buckets = new Map();
function addBucket(item) {
  for (let ix = Math.floor(item.minX / 32); ix <= Math.floor(item.maxX / 32); ix++) {
    for (let iz = Math.floor(item.minZ / 32); iz <= Math.floor(item.maxZ / 32); iz++) {
      const key = `${ix},${iz}`;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(item);
    }
  }
}
for (const item of buildingPolys) addBucket(item);

function nearBuildings(p) {
  const ix = Math.floor(p.x / 32);
  const iz = Math.floor(p.z / 32);
  const found = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dz = -1; dz <= 1; dz++) {
      const list = buckets.get(`${ix + dx},${iz + dz}`);
      if (list) found.push(...list);
    }
  }
  return found;
}

function nearRing(p, ring, pad) {
  if (pointInPoly(p, ring)) return true;
  for (let i = 1; i < ring.length; i++) if (distToSegment(p, ring[i - 1], ring[i]) < pad) return true;
  if (ring.length > 1) return distToSegment(p, ring[ring.length - 1], ring[0]) < pad;
  return false;
}

function blocked(p) {
  if (nearRing(p, campusRing, 0.4)) return true;
  for (const building of nearBuildings(p)) {
    if (p.x < building.minX - 1 || p.x > building.maxX + 1 || p.z < building.minZ - 1 || p.z > building.maxZ + 1) continue;
    if (nearRing(p, building.polygon, 0.45)) return true;
  }
  return false;
}

const ways = roads.features
  .filter((feature) => feature.geometry?.type === 'LineString' && feature.geometry.coordinates.length >= 2)
  .map((feature) => ({
    osmId: feature.properties.osm_id,
    tags: feature.properties,
    pts: feature.geometry.coordinates.map(([east, north]) => toGame(east, north)),
  }))
  .sort((a, b) => a.osmId - b.osmId);

const nodeCounts = new Map();
const forced = new Set();
for (const way of ways) {
  forced.add(keyOf(way.pts[0]));
  forced.add(keyOf(way.pts[way.pts.length - 1]));
  for (const point of way.pts) {
    const key = keyOf(point);
    nodeCounts.set(key, (nodeCounts.get(key) || 0) + 1);
  }
}
const junctionKeys = new Set();
for (const [key, count] of nodeCounts) {
  if (count >= 2 || forced.has(key)) junctionKeys.add(key);
}

function splitAtJunctions(pts) {
  const parts = [];
  let current = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    current.push(pts[i]);
    if ((junctionKeys.has(keyOf(pts[i])) || i === pts.length - 1) && current.length >= 2) {
      parts.push(current);
      current = [pts[i]];
    }
  }
  return parts;
}

const rawEdges = [];
for (const way of ways) {
  const dressTags = dress(way.tags);
  const oneway = way.tags.oneway === 'yes';
  const highway = way.tags.highway || 'road';
  const lanes = oneway ? Math.max(1, parseInt(way.tags.lanes || '1', 10) || 1) : 1;
  const width = laneWidth(highway, oneway);
  let part = 0;
  for (const piece of splitAtJunctions(way.pts)) {
    for (const clipped of clipPolyline(piece, blocked)) {
      rawEdges.push({
        osmId: way.osmId,
        part: part++,
        name: way.tags.name || null,
        kind: highway,
        oneway,
        lanes,
        width,
        ...dressTags,
        pts: clipped,
      });
    }
  }
}

const nodeMap = new Map();
function nodeId(point) {
  const key = keyOf(point);
  if (!nodeMap.has(key)) nodeMap.set(key, {id: '', x: round(point.x), z: round(point.z)});
  return key;
}
for (const edge of rawEdges) {
  nodeId(edge.pts[0]);
  nodeId(edge.pts[edge.pts.length - 1]);
}
const nodeKeys = [...nodeMap.keys()].sort();
nodeKeys.forEach((key, index) => {
  nodeMap.get(key).id = `n${index}`;
});

function asPairs(pts) {
  return pts.map((p) => [round(p.x), round(p.z)]);
}

const edges = [];
const lanes = [];
const sidewalks = [];
const shoulders = [];

for (const edge of rawEdges) {
  const id = `w${edge.osmId}-${edge.part}`;
  const from = nodeMap.get(keyOf(edge.pts[0])).id;
  const to = nodeMap.get(keyOf(edge.pts[edge.pts.length - 1])).id;
  const carriageway = edge.oneway ? edge.lanes * edge.width : edge.width * 2;
  edges.push({
    id,
    osmWay: edge.osmId,
    from,
    to,
    oneway: edge.oneway,
    lanes: edge.lanes,
    width: round(edge.oneway ? edge.width : edge.width),
    carriagewayM: round(carriageway),
    speedKmh: edge.speedKmh,
    speedMps: round(edge.speedKmh / 3.6),
    surface: edge.surface,
    surfaceSource: edge.surfaceSource,
    kind: edge.kind,
    name: edge.name,
    polyline: asPairs(edge.pts),
    length: round(polyLength(edge.pts)),
  });
  const directions = edge.oneway ? [1] : [1, -1];
  for (const direction of directions) {
    const center = direction === 1 ? edge.pts : [...edge.pts].reverse();
    for (let index = 0; index < edge.lanes; index++) {
      const right = (edge.lanes / 2 - index - 0.5) * edge.width;
      const shifted = offsetPolyline(center, -right);
      for (const piece of clipPolyline(shifted, blocked)) {
        lanes.push({
          id: `${id}${direction === 1 ? 'f' : 'b'}${index}-${lanes.length}`,
          edgeId: id,
          osmWay: edge.osmId,
          index,
          direction,
          oneway: edge.oneway,
          width: edge.width,
          polyline: asPairs(piece),
          length: round(polyLength(piece)),
        });
      }
    }
  }
  const side = carriageway / 2 + (edge.surface === 'asphalt' || edge.surface === 'paved' ? 1.8 : 0.8);
  for (const sign of [1, -1]) {
    const shifted = offsetPolyline(edge.pts, sign * side);
    const pieces = clipPolyline(shifted, blocked);
    const target = edge.surface === 'asphalt' || edge.surface === 'paved' ? sidewalks : shoulders;
    for (const piece of pieces) {
      target.push({
        edgeId: id,
        side: sign === 1 ? 'left' : 'right',
        width: edge.surface === 'asphalt' || edge.surface === 'paved' ? 2 : 1.2,
        polyline: asPairs(piece),
      });
    }
  }
}

lanes.sort((a, b) => a.id.localeCompare(b.id));
edges.sort((a, b) => a.id.localeCompare(b.id, undefined, {numeric: true}));

const degree = new Map();
for (const edge of edges) {
  degree.set(edge.from, (degree.get(edge.from) || 0) + 1);
  degree.set(edge.to, (degree.get(edge.to) || 0) + 1);
}
const junctions = nodeKeys
  .map((key) => nodeMap.get(key))
  .filter((node) => (degree.get(node.id) || 0) >= 3)
  .map((node) => ({nodeId: node.id, type: 'priority', source: 'unmarked'}));

function levelsFor(tags, osmId) {
  const tagged = parseInt(tags['building:levels'] || '', 10);
  if (Number.isFinite(tagged) && tagged > 0) return {levels: tagged, levelsVerified: true};
  const id = typeof osmId === 'number' ? osmId : 0;
  return {levels: 1 + (id % 3), levelsVerified: false};
}

const buildingOut = buildingPolys
  .map((building) => {
    const levels = levelsFor(building.tags, building.osmId);
    return {
      osmId: building.osmId,
      name: building.tags.name || null,
      polygon: asPairs(building.polygon),
      levels: levels.levels,
      levelsVerified: levels.levelsVerified,
      heightM: round(heights.groundFloorM + levels.levels * heights.metersPerLevel),
      longAxisBearingDeg: axisBearing(building.polygon),
    };
  })
  .sort((a, b) => String(a.osmId).localeCompare(String(b.osmId), undefined, {numeric: true}));

const pois = poisFc.features
  .filter((feature) => feature.geometry?.type === 'Point' && feature.properties.natural !== 'tree')
  .map((feature) => {
    const [east, north] = feature.geometry.coordinates;
    const point = toGame(east, north);
    return {
      osmId: feature.properties.osm_id,
      name: feature.properties.name || null,
      amenity: feature.properties.amenity || null,
      shop: feature.properties.shop || null,
      x: point.x,
      z: point.z,
    };
  })
  .sort((a, b) => a.osmId - b.osmId);

const entrancePoint = toGame(entrances.pedestrian.east, entrances.pedestrian.north);

const world = {
  version: 1,
  attribution: '© OpenStreetMap contributors',
  license: 'ODbL',
  frame: {
    origin: {lat: 6.1636914, lon: 1.2347113},
    lbsOsmNode: {id: 11151927642, lat: 6.1636248, lon: 1.2346404},
    metersPerUnit: 1,
    axes: 'x=east, z=-north',
    buildingRadiusM: 250,
  },
  presentation: {
    primaryView: 'third-person',
    cityView: 'optional',
    roomCap: 8,
  },
  nodes: nodeKeys.map((key) => {
    const node = nodeMap.get(key);
    return {id: node.id, x: node.x, z: node.z};
  }),
  edges,
  lanes,
  sidewalks,
  shoulders,
  junctions,
  buildings: buildingOut,
  pois,
  masks: {
    campus: {
      verified: groundsFc.features[0].properties.verified,
      polygon: asPairs(campusRing),
    },
    parking: {
      verified: parkingFeature.properties.verified,
      way: parkingWay,
      approachWay,
      polygon: asPairs(parkingRing),
    },
  },
  entrances: {
    verified: entrances.verified,
    pedestrian: {
      facing: entrances.pedestrian.facing,
      osmWay: entrances.pedestrian.osmWay,
      x: entrancePoint.x,
      z: entrancePoint.z,
    },
    vehicleGate: null,
  },
  vehicleAccess: {
    campus: false,
    verified: true,
    parkingWay,
    approachWay,
    note: 'Boulevard côté LBS (sud vers nord) puis virage dans la rue sud jusqu’au parking. Aucune arête ne relie une route au campus.',
  },
};

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (parkingFeature.properties.verified !== true || parkingWay !== 227967957) {
  fail('parking override must be verified way 227967957');
}
if (entrances.verified !== true || entrances.vehicleGate !== null) fail('pedestrian entrance must be verified and vehicle gate empty');
if (groundsFc.features[0].properties.verified !== false) fail('school grounds must stay unverified');

const lbsCluster = buildingsFc.features.filter((feature) => {
  const id = feature.properties.osm_id;
  return typeof id === 'number' && id >= 1333673850 && id <= 1333673866;
});
for (const feature of lbsCluster) {
  for (const [east, north] of featureRing(feature)) {
    const point = toGame(east, north);
    if (!pointInPoly(point, campusRing)) fail(`LBS building ${feature.properties.osm_id} sticks out of the campus mask at ${point.x},${point.z}`);
  }
}
for (const edge of edges) {
  for (const [x, z] of edge.polyline) {
    if (pointInPoly({x, z}, campusRing)) fail(`edge ${edge.id} enters the campus`);
  }
}
for (const lane of lanes) {
  for (const [x, z] of lane.polyline) {
    const point = {x, z};
    if (pointInPoly(point, campusRing)) fail(`lane ${lane.id} enters the campus`);
    for (const building of nearBuildings(point)) {
      if (pointInPoly(point, building.polygon)) fail(`lane ${lane.id} enters building ${building.osmId}`);
    }
  }
  if (lane.oneway && lane.direction !== 1) fail(`one-way lane ${lane.id} runs backwards`);
}
for (const sidewalk of sidewalks) {
  const edge = edges.find((item) => item.id === sidewalk.edgeId);
  const laneLines = lanes.filter((lane) => lane.edgeId === sidewalk.edgeId);
  for (const [x, z] of sidewalk.polyline) {
    const point = {x, z};
    for (const lane of laneLines) {
      if (distToPolyline(point, lane.polyline.map(([px, pz]) => ({x: px, z: pz}))) < 0.4) {
        fail(`sidewalk of ${edge.id} meets a lane`);
      }
    }
  }
}
const boulevardEdges = edges.filter((edge) => edge.name === 'Boulevard Jean-Paul II');
if (!boulevardEdges.length || boulevardEdges.some((edge) => edge.surface !== 'asphalt' || !edge.oneway)) {
  fail('boulevard must be one-way asphalt');
}
const nearResidential = edges.filter((edge) => edge.kind === 'residential' && edge.polyline.some(([x, z]) => Math.hypot(x, z) < 140));
if (!nearResidential.length || nearResidential.some((edge) => edge.surface !== 'sand' || edge.speedKmh >= Math.min(...boulevardEdges.map((edge) => edge.speedKmh)))) {
  fail('residential streets near LBS must be sand and slower than the boulevard');
}
const sandRatio = Math.max(...nearResidential.map((edge) => edge.speedKmh)) / Math.min(...boulevardEdges.map((edge) => edge.speedKmh));
if (sandRatio > 0.6) fail('sand speed is above 60% of the boulevard');
const parkingNodes = new Set(edges.filter((edge) => edge.osmWay === parkingWay).flatMap((edge) => [edge.from, edge.to]));
const approachNodes = new Set(edges.filter((edge) => edge.osmWay === approachWay).flatMap((edge) => [edge.from, edge.to]));
if (![...parkingNodes].some((id) => approachNodes.has(id))) fail('south street is not connected to the LBS carriageway');
const parkingCenter = parkingRing.reduce((acc, point) => ({x: acc.x + point.x, z: acc.z + point.z}), {x: 0, z: 0});
parkingCenter.x /= parkingRing.length;
parkingCenter.z /= parkingRing.length;
const street = edges.find((edge) => edge.osmWay === parkingWay);
if (!street || distToPolyline(parkingCenter, street.polyline.map(([x, z]) => ({x, z}))) > 4) fail('parking is not on the south street');
if (parkingRing.some((point) => pointInPoly(point, campusRing))) fail('parking overlaps the campus');
const entranceBuilding = buildingOut.find((building) => building.osmId === entrances.pedestrian.osmWay);
if (!entranceBuilding) fail('entrance building missing');
const entrancePoly = entranceBuilding.polygon.map(([x, z]) => ({x, z}));
let cx = 0;
let cz = 0;
for (const point of entrancePoly) {
  cx += point.x;
  cz += point.z;
}
cx /= entrancePoly.length;
cz /= entrancePoly.length;
if (entrancePoint.x >= cx) fail('pedestrian entrance is not on the west side of its building');
if (Math.hypot(entrancePoint.x - cx, entrancePoint.z - cz) > 20) fail('pedestrian entrance is far from its building');
if (!pointInPoly(entrancePoint, campusRing)) fail('pedestrian entrance is outside the campus mask');

const json = `${JSON.stringify(world, null, 2)}\n`;
const hash = crypto.createHash('sha256').update(json).digest('hex');
const check = process.argv.includes('--check');
if (check) {
  const disk = fs.readFileSync(outPath, 'utf8');
  const diskHash = fs.readFileSync(hashPath, 'utf8').trim();
  if (disk !== json || diskHash !== hash) fail('world/lbs-world.json is stale. Run npm run world:build');
  console.log(`ok ${hash}`);
} else {
  fs.writeFileSync(outPath, json);
  fs.writeFileSync(hashPath, `${hash}\n`);
  console.log(JSON.stringify({
    nodes: world.nodes.length,
    edges: edges.length,
    lanes: lanes.length,
    sidewalks: sidewalks.length,
    buildings: buildingOut.length,
    pois: pois.length,
    hash,
  }));
}

import map from './data/lome-map.json';
import {CAMPUS_LIMIT_X, CAMPUS_LIMIT_Z} from './terrain';

/**
 * Road network for the current campus frame.
 *
 * Coordinates come from `lome-map.json` with no lateral slide. The old
 * `LOME_SHIFT_X` existed only to drag Boulevard Jean-Paul II across the school
 * yard; it is gone. Roads that still enter the playable campus (the map origin
 * sits on LBS and the yard is a 40 m square) are cut out, so neither the mesh
 * nor a vehicle can cross the fence or a building footprint.
 *
 * One-way: every `secondary` way in this extract is a carriageway of Boulevard
 * Jean-Paul II. OSM marks those ways `oneway=yes` and the stored point order
 * is the travel direction (south→north on the LBS side, way 578614282;
 * north→south on the far carriageway, way 447590199). Residential streets in
 * the extract are two-way and drive on the right.
 */

export type Pt = [number, number];

export type RoadPiece = {kind: string; name: string | null; pts: Pt[]};

export type LaneSample = {d: number; x: number; z: number; rot: number};

export type Lane = {
  pts: Pt[];
  center: Pt[];
  length: number;
  halfWidth: number;
  boulevard: boolean;
  oneway: boolean;
  /** +1 follows the source polyline. −1 is the opposite direction of a two-way street. */
  direction: 1 | -1;
  samples: LaneSample[];
};

type RawRoad = {kind: string; name: string | null; pts: Pt[]};
type RawBuilding = {x: number; z: number; w: number; d: number};

const MIN_LANE_LENGTH = 8;
const SHOULDER = 1.1;
/** How far a vehicle body reaches past its anchor (bus is the longest). */
const BODY_REACH = 1.55;
const BODY_SIDE = 0.75;
/** Two-way lanes sit this far to the right of the centreline. One-way lanes stay on it. */
const RIGHT_OFFSET = 0.65;

const sourceRoads = map.roads as RawRoad[];
const buildings = map.buildings as RawBuilding[];

export function roadHalfWidth(kind: string) {
  if (kind === 'secondary') return 3.1;
  if (kind === 'tertiary') return 2.2;
  return 1.5;
}

export function isInsideCampus(x: number, z: number) {
  return Math.abs(x) <= CAMPUS_LIMIT_X && Math.abs(z) <= CAMPUS_LIMIT_Z;
}

export function isInsideBuilding(x: number, z: number) {
  return buildings.some(building => Math.abs(x - building.x) <= building.w / 2 && Math.abs(z - building.z) <= building.d / 2);
}

/** Campus or building, including the vehicle body (nose, tail, and sides). */
export function vehicleTouchesCampus(x: number, z: number, rot: number) {
  return bodyPoints(x, z, rot).some(point => isInsideCampus(point[0], point[1]));
}

export function vehicleTouchesBuilding(x: number, z: number, rot: number) {
  return bodyPoints(x, z, rot).some(point => isInsideBuilding(point[0], point[1]));
}

function bodyPoints(x: number, z: number, rot: number): Pt[] {
  const fx = Math.sin(rot);
  const fz = Math.cos(rot);
  const rx = fz;
  const rz = -fx;
  const points: Pt[] = [[x, z]];
  for (const forward of [-BODY_REACH, BODY_REACH]) {
    for (const side of [-BODY_SIDE, BODY_SIDE]) {
      points.push([x + fx * forward + rx * side, z + fz * forward + rz * side]);
    }
  }
  return points;
}

function blocked(x: number, z: number, campusMargin: number, buildingPad: number) {
  if (Math.abs(x) <= CAMPUS_LIMIT_X + campusMargin && Math.abs(z) <= CAMPUS_LIMIT_Z + campusMargin) return true;
  return buildings.some(building => Math.abs(x - building.x) <= building.w / 2 + buildingPad && Math.abs(z - building.z) <= building.d / 2 + buildingPad);
}

function boundary(outside: Pt, inside: Pt, campusMargin: number, buildingPad: number): Pt {
  let out = outside;
  let inn = inside;
  for (let i = 0; i < 18; i++) {
    const mid: Pt = [(out[0] + inn[0]) / 2, (out[1] + inn[1]) / 2];
    if (blocked(mid[0], mid[1], campusMargin, buildingPad)) inn = mid;
    else out = mid;
  }
  return out;
}

export function clipPolyline(pts: Pt[], campusMargin: number, buildingPad = 0.6): Pt[][] {
  const pieces: Pt[][] = [];
  let current: Pt[] = [];
  const emit = (point: Pt) => {
    const last = current[current.length - 1];
    if (last && Math.hypot(last[0] - point[0], last[1] - point[1]) < 1e-3) return;
    current.push(point);
  };
  const close = () => {
    if (current.length >= 2) pieces.push(current);
    current = [];
  };
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.max(1, Math.ceil(length / 0.5));
    let previous = a;
    let previousInside = blocked(a[0], a[1], campusMargin, buildingPad);
    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      const point: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      const pointInside = blocked(point[0], point[1], campusMargin, buildingPad);
      if (!previousInside && !pointInside) {
        emit(previous);
        emit(point);
      } else if (!previousInside && pointInside) {
        emit(previous);
        emit(boundary(previous, point, campusMargin, buildingPad));
        close();
      } else if (previousInside && !pointInside) {
        close();
        emit(boundary(point, previous, campusMargin, buildingPad));
        emit(point);
      }
      previous = point;
      previousInside = pointInside;
    }
  }
  close();
  return pieces.filter(piece => polylineLength(piece) > MIN_LANE_LENGTH);
}

function polylineLength(pts: Pt[]) {
  let length = 0;
  for (let i = 1; i < pts.length; i++) length += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return length;
}

/** Positive `amount` shifts to the left of travel. Right-hand traffic uses a negative amount. */
function offset(pts: Pt[], amount: number): Pt[] {
  if (amount === 0) return pts.map(point => [point[0], point[1]]);
  return pts.map((point, index) => {
    const prev = pts[Math.max(0, index - 1)];
    const next = pts[Math.min(pts.length - 1, index + 1)];
    const dx = next[0] - prev[0];
    const dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    return [point[0] + (-dz / len) * amount, point[1] + (dx / len) * amount];
  });
}

function toLane(pts: Pt[], center: Pt[], road: RawRoad, direction: 1 | -1): Lane | null {
  const cleaned = pts.filter((point, index) => index === 0 || Math.hypot(point[0] - pts[index - 1][0], point[1] - pts[index - 1][1]) > 1e-3);
  if (cleaned.length < 2) return null;
  const samples: LaneSample[] = [];
  let length = 0;
  for (let i = 1; i < cleaned.length; i++) {
    const dx = cleaned[i][0] - cleaned[i - 1][0];
    const dz = cleaned[i][1] - cleaned[i - 1][1];
    const rot = Math.atan2(dx, dz);
    if (samples.length === 0) samples.push({d: 0, x: cleaned[0][0], z: cleaned[0][1], rot});
    length += Math.hypot(dx, dz);
    samples.push({d: length, x: cleaned[i][0], z: cleaned[i][1], rot});
  }
  if (length <= MIN_LANE_LENGTH) return null;
  const oneway = road.kind === 'secondary';
  return {
    pts: cleaned,
    center,
    length,
    halfWidth: oneway ? 1.4 : 0.9,
    boulevard: oneway,
    oneway,
    direction,
    samples,
  };
}

function buildPieces(roads: RawRoad[]) {
  const pieces: RoadPiece[] = [];
  for (const road of roads) {
    if (road.pts.length < 2) continue;
    // Keep the drawn ribbon, including its shoulder, outside the fence.
    const margin = roadHalfWidth(road.kind) + SHOULDER + 0.25;
    for (const pts of clipPolyline(road.pts, margin, 0.6)) pieces.push({kind: road.kind, name: road.name, pts});
  }
  return pieces;
}

function buildLanes(roads: RawRoad[]) {
  const lanes: Lane[] = [];
  for (const road of roads) {
    if (road.pts.length < 2) continue;
    const margin = roadHalfWidth(road.kind) + SHOULDER + 0.25;
    const oneway = road.kind === 'secondary';
    for (const center of clipPolyline(road.pts, margin, 0.6)) {
      const paths: {pts: Pt[]; direction: 1 | -1}[] = [{pts: center, direction: 1}];
      if (!oneway) paths.push({pts: [...center].reverse(), direction: -1});
      for (const path of paths) {
        const shifted = offset(path.pts, oneway ? 0 : -RIGHT_OFFSET);
        // Body clearance, so the nose and the sides stay out of the yard and out of buildings.
        for (const piece of clipPolyline(shifted, BODY_REACH + BODY_SIDE, BODY_REACH + BODY_SIDE)) {
          const lane = toLane(piece, center, road, path.direction);
          if (!lane) continue;
          const clear = lane.samples.every(sample => !vehicleTouchesCampus(sample.x, sample.z, sample.rot) && !vehicleTouchesBuilding(sample.x, sample.z, sample.rot));
          if (clear) lanes.push(lane);
        }
      }
    }
  }
  return lanes;
}

export const roadPieces: RoadPiece[] = buildPieces(sourceRoads);
export const lanes: Lane[] = buildLanes(sourceRoads);

export function sampleLane(lane: Lane, distance: number) {
  const wrapped = ((distance % lane.length) + lane.length) % lane.length;
  const samples = lane.samples;
  let lo = 0;
  let hi = samples.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].d < wrapped) lo = mid + 1;
    else hi = mid;
  }
  if (lo === 0) lo = 1;
  const b = samples[lo];
  const a = samples[lo - 1];
  const span = Math.max(0.001, b.d - a.d);
  const t = (wrapped - a.d) / span;
  return {x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, rot: b.rot};
}

export function distanceToPolyline(pts: Pt[], x: number, z: number) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const ax = pts[i - 1][0];
    const az = pts[i - 1][1];
    const bx = pts[i][0];
    const bz = pts[i][1];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)));
  }
  return best;
}

/**
 * Positive when the lane sits to the right of its travel direction.
 * Zero means the lane is on the centreline (one-way carriageway).
 */
export function rightHandBias(lane: Lane) {
  const mid = sampleLane(lane, lane.length / 2);
  let bestX = lane.center[0][0];
  let bestZ = lane.center[0][1];
  let bestDistance = Infinity;
  for (let i = 1; i < lane.center.length; i++) {
    const ax = lane.center[i - 1][0];
    const az = lane.center[i - 1][1];
    const bx = lane.center[i][0];
    const bz = lane.center[i][1];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((mid.x - ax) * dx + (mid.z - az) * dz) / len2));
    const cx = ax + dx * t;
    const cz = az + dz * t;
    const distance = Math.hypot(mid.x - cx, mid.z - cz);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestX = cx;
      bestZ = cz;
    }
  }
  const ox = mid.x - bestX;
  const oz = mid.z - bestZ;
  const fx = Math.sin(mid.rot);
  const fz = Math.cos(mid.rot);
  return ox * fz + oz * -fx;
}

export function buildingOverlapsCampus(building: RawBuilding) {
  const separatedX = Math.abs(building.x) > CAMPUS_LIMIT_X + building.w / 2;
  const separatedZ = Math.abs(building.z) > CAMPUS_LIMIT_Z + building.d / 2;
  return !separatedX && !separatedZ;
}

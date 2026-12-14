import * as THREE from 'three';
import map from './data/lome-map.json';

/** Walkable campus. The fence and the movement check share these edges. */
export const CAMPUS_LIMIT_X = 20;
export const CAMPUS_LIMIT_Z = 20;

/**
 * Snow height. The plaza the buildings stand on is flat so interiors and
 * routes stay put. Outside that plaza the ground rises into snowbanks.
 */
export function groundHeight(x: number, z: number) {
  const ax = Math.abs(x);
  const az = Math.abs(z);
  if (ax < 15.5 && az < 10.5) return 0;
  const edge = Math.max(0, Math.max(ax - 16, az - 11));
  const bank = Math.min(2.4, edge * 0.07);
  const hills = Math.sin(x * 0.065) * Math.cos(z * 0.05) * 0.9 * Math.min(1, edge / 10);
  const far = Math.sin(x * 0.02 + 1.3) * Math.cos(z * 0.018) * 1.4 * Math.min(1, Math.max(0, edge - 18) / 24);
  return bank + hills + far;
}

export type GroundedProp = {id: string; x: number; z: number; lift: number};

/** Outdoor props. `lift` is extra height above the snow; 0 means the base sits on it. */
export const OUTDOOR_PROPS: readonly GroundedProp[] = [
  {id: 'pine-west', x: -18.2, z: 4.2, lift: 0},
  {id: 'pine-east', x: 18.4, z: -3.6, lift: 0},
  {id: 'pine-north', x: 4.5, z: -17.6, lift: 0},
  {id: 'pine-south', x: -6.2, z: 17.4, lift: 0},
  {id: 'lamp-west', x: -16.8, z: 8.4, lift: 0},
  {id: 'lamp-east', x: 16.6, z: 8.2, lift: 0},
  {id: 'fence-north', x: 0, z: -19.35, lift: 0},
  {id: 'fence-south', x: 0, z: 19.35, lift: 0},
  {id: 'fence-west', x: -19.35, z: 0, lift: 0},
  {id: 'fence-east', x: 19.35, z: 0, lift: 0},
];

/** Move an object's origin onto the snow. The mesh above that origin is local. */
export function placeOnGround(object: THREE.Object3D, x: number, z: number, lift = 0) {
  object.position.set(x, groundHeight(x, z) + lift, z);
  object.userData.grounded = true;
  object.userData.baseY = groundHeight(x, z) + lift;
  return object;
}

export function propBaseY(prop: GroundedProp) {
  return groundHeight(prop.x, prop.z) + prop.lift;
}

/** Top-down fence and player dot. Coordinates match the walkable campus. */
export function drawMinimap(canvas: HTMLCanvasElement, x: number, z: number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#c47a45';
  ctx.fillRect(0, 0, width, height);
  const span = 70;
  const project = (px: number, pz: number) => [width / 2 + (px / span) * (width / 2 - 8), height / 2 - (pz / span) * (height / 2 - 8)];
  ctx.strokeStyle = '#3c4650';
  ctx.lineWidth = 2;
  for (const road of map.roads) {
    ctx.beginPath();
    road.pts.forEach((point, index) => {
      const [sx, sy] = project(point[0], point[1]);
      if (index === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.stroke();
  }
  ctx.fillStyle = '#f3e2c8';
  for (const building of map.buildings) {
    if (Math.hypot(building.x, building.z) > span) continue;
    const [sx, sy] = project(building.x, building.z);
    ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
  }
  const [sx, sy] = project(x, z);
  ctx.fillStyle = '#ce4b48';
  ctx.beginPath();
  ctx.arc(sx, sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

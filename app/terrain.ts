import * as THREE from 'three';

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
  const bank = Math.min(1.8, edge * edge * 0.22);
  const roll = Math.sin(x * 0.18) * Math.cos(z * 0.16) * 0.12 * Math.min(1, edge);
  return bank + roll;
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
  ctx.fillStyle = '#16343c';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#f2ca87';
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, width - 16, height - 16);
  const px = 8 + ((x + CAMPUS_LIMIT_X) / (CAMPUS_LIMIT_X * 2)) * (width - 16);
  const py = 8 + ((z + CAMPUS_LIMIT_Z) / (CAMPUS_LIMIT_Z * 2)) * (height - 16);
  ctx.fillStyle = '#e7f6ff';
  ctx.fillRect(width / 2 - 10, 10, 20, 6);
  ctx.fillStyle = '#ce4b48';
  ctx.beginPath();
  ctx.arc(px, py, 4, 0, Math.PI * 2);
  ctx.fill();
}

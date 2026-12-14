import * as THREE from 'three';

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  geometry.translate(x, y, z);
  return geometry;
}

function wheel(x: number, y: number, z: number, radius = 0.28, width = 0.16) {
  const geometry = new THREE.CylinderGeometry(radius, radius, width, 8);
  geometry.rotateZ(Math.PI / 2);
  geometry.translate(x, y, z);
  return geometry;
}

function merge(parts: {geometry: THREE.BufferGeometry; color: string}[]) {
  let count = 0;
  for (const part of parts) count += part.geometry.getAttribute('position').count;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const indices: number[] = [];
  let vertex = 0;
  let offset = 0;
  for (const part of parts) {
    const src = part.geometry.getAttribute('position').array as Float32Array;
    positions.set(src, offset);
    const tint = new THREE.Color(part.color);
    for (let i = 0; i < src.length; i += 3) {
      colors[offset + i] = tint.r;
      colors[offset + i + 1] = tint.g;
      colors[offset + i + 2] = tint.b;
    }
    const index = part.geometry.getIndex();
    if (index) for (let i = 0; i < index.count; i++) indices.push(index.getX(i) + vertex);
    vertex += src.length / 3;
    offset += src.length;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

const paint = '#ffffff';
const glass = '#243848';
const rubber = '#1a1c1e';
const rider = '#c48a62';

/** Street-scale vehicles. Local +z is the nose. Vertex white takes the instance colour. */
export function vehicleGeometry(kind: 'zem' | 'car' | 'taxi' | 'bus') {
  if (kind === 'zem') {
    return merge([
      {geometry: box(0.38, 0.32, 1.7, 0, 0.48, 0), color: paint},
      {geometry: box(0.22, 0.12, 0.7, 0, 0.66, 0.15), color: '#2a241c'},
      {geometry: box(0.28, 0.48, 0.32, 0, 0.95, -0.05), color: rider},
      {geometry: box(0.22, 0.22, 0.22, 0, 1.28, -0.02), color: rider},
      {geometry: box(0.26, 0.1, 0.26, 0, 1.4, -0.02), color: '#1d2430'},
      {geometry: box(0.46, 0.06, 0.08, 0, 0.72, 0.55), color: '#2a241c'},
      {geometry: wheel(-0.22, 0.28, 0.48, 0.28, 0.1), color: rubber},
      {geometry: wheel(0.22, 0.28, 0.48, 0.28, 0.1), color: rubber},
      {geometry: wheel(-0.2, 0.28, -0.48, 0.28, 0.1), color: rubber},
      {geometry: wheel(0.2, 0.28, -0.48, 0.28, 0.1), color: rubber},
    ]);
  }
  if (kind === 'bus') {
    return merge([
      {geometry: box(1.45, 1.15, 2.85, 0, 0.85, 0), color: paint},
      {geometry: box(1.28, 0.42, 2.2, 0, 1.22, 0.1), color: glass},
      {geometry: box(1.48, 0.12, 2.9, 0, 0.55, 0), color: '#f4f0e4'},
      {geometry: wheel(-0.62, 0.28, 0.85), color: rubber},
      {geometry: wheel(0.62, 0.28, 0.85), color: rubber},
      {geometry: wheel(-0.62, 0.28, -0.85), color: rubber},
      {geometry: wheel(0.62, 0.28, -0.85), color: rubber},
    ]);
  }
  const roof = kind === 'taxi' ? [{geometry: box(0.42, 0.16, 0.28, 0, 1.28, 0), color: '#141414'}] : [];
  return merge([
    {geometry: box(1.2, 0.48, 2.35, 0, 0.5, 0), color: paint},
    {geometry: box(1.05, 0.4, 1.15, 0, 0.9, 0.05), color: paint},
    {geometry: box(0.96, 0.28, 1.05, 0, 0.92, 0.08), color: glass},
    {geometry: wheel(-0.58, 0.28, 0.72), color: rubber},
    {geometry: wheel(0.58, 0.28, 0.72), color: rubber},
    {geometry: wheel(-0.58, 0.28, -0.72), color: rubber},
    {geometry: wheel(0.58, 0.28, -0.72), color: rubber},
    ...roof,
  ]);
}

export function brakeGeometry() {
  return merge([
    {geometry: box(0.16, 0.1, 0.06, -0.38, 0, 0), color: '#ff2a22'},
    {geometry: box(0.16, 0.1, 0.06, 0.38, 0, 0), color: '#ff2a22'},
  ]);
}

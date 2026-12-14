import * as THREE from 'three';

function box(w: number, h: number, d: number, x: number, y: number, z: number) {
  const geometry = new THREE.BoxGeometry(w, h, d);
  geometry.translate(x, y, z);
  return geometry;
}

function merge(parts: THREE.BufferGeometry[]) {
  let count = 0;
  for (const part of parts) count += part.getAttribute('position').count;
  const positions = new Float32Array(count * 3);
  const indices: number[] = [];
  let vertex = 0;
  let offset = 0;
  for (const part of parts) {
    const src = part.getAttribute('position').array as Float32Array;
    positions.set(src, offset);
    const index = part.getIndex();
    if (index) for (let i = 0; i < index.count; i++) indices.push(index.getX(i) + vertex);
    vertex += src.length / 3;
    offset += src.length;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Low-poly vehicles readable from the street camera. Local +z is the nose. */
export function vehicleGeometry(kind: 'zem' | 'car' | 'taxi' | 'bus') {
  if (kind === 'zem') {
    return merge([
      box(.32, .28, 1.25, 0, .32, 0),
      box(.16, .42, .28, 0, .72, .05),
      box(.22, .16, .22, 0, .98, .02),
      box(.08, .22, .08, -.18, .16, .4),
      box(.08, .22, .08, .18, .16, .4),
      box(.08, .22, .08, -.18, .16, -.4),
      box(.08, .22, .08, .18, .16, -.4),
    ]);
  }
  if (kind === 'bus') {
    return merge([
      box(1.35, .95, 3.6, 0, .7, 0),
      box(1.15, .38, 2.2, 0, 1.15, .15),
      box(.2, .18, .2, -.55, .22, 1.2),
      box(.2, .18, .2, .55, .22, 1.2),
      box(.2, .18, .2, -.55, .22, -1.2),
      box(.2, .18, .2, .55, .22, -1.2),
    ]);
  }
  const roof = kind === 'taxi' ? [box(.45, .12, .28, 0, 1.15, 0)] : [];
  return merge([
    box(1.05, .42, 2.25, 0, .4, 0),
    box(.9, .38, 1.05, 0, .78, .05),
    box(.22, .2, .22, -.48, .18, .7),
    box(.22, .2, .22, .48, .18, .7),
    box(.22, .2, .22, -.48, .18, -.7),
    box(.22, .2, .22, .48, .18, -.7),
    ...roof,
  ]);
}

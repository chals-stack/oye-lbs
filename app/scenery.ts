import * as THREE from 'three';
import map from './data/lome-map.json';
import {groundHeight} from './terrain';

type Pt = [number, number];
type Road = {kind: string; name: string | null; pts: Pt[]};
type Building = {x: number; z: number; w: number; d: number; floors: number; name: string | null};

const roads = map.roads as Road[];
const buildings = map.buildings as Building[];

function ribbon(pts: Pt[], half: number) {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(pts.length - 1, i + 1)];
    const dx = next[0] - prev[0];
    const dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    const px = -dz / len * half;
    const pz = dx / len * half;
    const y = groundHeight(pts[i][0], pts[i][1]) + 0.04;
    positions.push(pts[i][0] + px, y, pts[i][1] + pz, pts[i][0] - px, y, pts[i][1] - pz);
    if (i > 0) {
      const b = i * 2;
      indices.push(b - 2, b - 1, b, b - 1, b + 1, b);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Tropical Lomé block around LBS, traced from OpenStreetMap and dressed for Christmas. */
export function dressScenery(parent: THREE.Group, material: (color: string, metalness?: number, roughness?: number) => THREE.Material) {
  const compact = (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || navigator.webdriver;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(compact ? 78 : 96, 40), material('#c47a45', 0, 1));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.08;
  ground.receiveShadow = true;
  parent.add(ground);
  const sand = new THREE.Mesh(new THREE.RingGeometry(18, compact ? 70 : 88, 28), material('#e4c98a', 0, 1));
  sand.rotation.x = -Math.PI / 2;
  sand.position.y = -0.05;
  parent.add(sand);

  const asphaltParts: THREE.BufferGeometry[] = [];
  const shoulderParts: THREE.BufferGeometry[] = [];
  for (const road of roads) {
    const half = road.kind === 'secondary' ? 3.1 : road.kind === 'tertiary' ? 2.2 : 1.5;
    asphaltParts.push(ribbon(road.pts, half));
    shoulderParts.push(ribbon(road.pts, half + 1.1));
  }
  if (shoulderParts.length) {
    const shoulders = new THREE.Mesh(merge(shoulderParts), material('#e7d7a4', 0, 1));
    shoulders.receiveShadow = true;
    parent.add(shoulders);
  }
  if (asphaltParts.length) {
    const asphalt = new THREE.Mesh(merge(asphaltParts), material('#3c4650', 0, 0.92));
    asphalt.receiveShadow = true;
    parent.add(asphalt);
  }

  const shown = compact ? buildings.slice(0, 48) : buildings;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const blocks = new THREE.InstancedMesh(box, material('#f3e2c8'), shown.length);
  const roofs = new THREE.InstancedMesh(box, material('#b5523a'), shown.length);
  const shades = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 8), new THREE.MeshBasicMaterial({color: '#6a3a28', transparent: true, opacity: 0.18, depthWrite: false}), shown.length);
  const colors = [new THREE.Color('#f4e2c4'), new THREE.Color('#f2d15a'), new THREE.Color('#7fbfb0'), new THREE.Color('#e07a6a'), new THREE.Color('#f7efe2'), new THREE.Color('#6ea0c8')];
  const dummy = new THREE.Object3D();
  shown.forEach((building, index) => {
    const y = groundHeight(building.x, building.z);
    const height = 2.2 + building.floors * 1.7;
    dummy.position.set(building.x, y + height / 2, building.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(building.w, height, building.d);
    dummy.updateMatrix();
    blocks.setMatrixAt(index, dummy.matrix);
    blocks.setColorAt(index, colors[index % colors.length]);
    dummy.position.y = y + height + 0.12;
    dummy.scale.set(building.w * 1.04, 0.28, building.d * 1.04);
    dummy.updateMatrix();
    roofs.setMatrixAt(index, dummy.matrix);
    dummy.position.set(building.x, y + 0.03, building.z);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.scale.set(building.w * 0.7, building.d * 0.7, 1);
    dummy.updateMatrix();
    shades.setMatrixAt(index, dummy.matrix);
  });
  if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;
  parent.add(blocks, roofs, shades);
  addFacades(parent, shown, material);

  addPalms(parent, material, compact);
  addBoulevardLights(parent, compact);
  addMarket(parent, material);
  addYas(parent, material);
  addChristmasPalm(parent, material);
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

function addFacades(parent: THREE.Group, shown: Building[], material: (color: string, metalness?: number, roughness?: number) => THREE.Material) {
  const windowCount = shown.length * 3;
  const windows = new THREE.InstancedMesh(new THREE.PlaneGeometry(.42, .55), new THREE.MeshBasicMaterial({color: '#1d3344'}), windowCount);
  const doors = new THREE.InstancedMesh(new THREE.BoxGeometry(.55, .95, .08), material('#5c3a28'), shown.length);
  const signs = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, .28, .08), material('#f2d23a', 0, .4), shown.length);
  const balconies = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, .08, .45), material('#efe6d4'), shown.length);
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .7, .12), material('#e7d7b0'), shown.length * 2);
  const dummy = new THREE.Object3D();
  let windowIndex = 0;
  let doorIndex = 0;
  let signIndex = 0;
  let balconyIndex = 0;
  let wallIndex = 0;
  shown.forEach(building => {
    const y = groundHeight(building.x, building.z);
    const faceZ = building.z + building.d / 2 + 0.05;
    for (let column = 0; column < 3 && windowIndex < windows.count; column++) {
      dummy.position.set(building.x - building.w * .28 + column * building.w * .28, y + 1.5 + (building.floors > 1 ? .9 : 0), faceZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      windows.setMatrixAt(windowIndex++, dummy.matrix);
    }
    dummy.position.set(building.x, y + .5, faceZ);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    doors.setMatrixAt(doorIndex++, dummy.matrix);
    if (Math.abs(building.z) < 28) {
      dummy.position.set(building.x, y + 2.15, faceZ + .02);
      dummy.scale.set(Math.min(1.4, building.w * .45), 1, 1);
      dummy.updateMatrix();
      signs.setMatrixAt(signIndex, dummy.matrix);
      signIndex++;
    }
    if (building.floors > 1 && balconyIndex < balconies.count) {
      dummy.position.set(building.x, y + 1.7, faceZ + .15);
      dummy.scale.set(Math.min(building.w * .7, 2.2), 1, 1);
      dummy.updateMatrix();
      balconies.setMatrixAt(balconyIndex++, dummy.matrix);
    }
    if (wallIndex + 1 < walls.count && Math.hypot(building.x, building.z) > 16) {
      dummy.position.set(building.x - building.w * .35, y + .35, faceZ + .8);
      dummy.scale.set(building.w * .4, 1, 1);
      dummy.updateMatrix();
      walls.setMatrixAt(wallIndex++, dummy.matrix);
      dummy.position.x = building.x + building.w * .35;
      dummy.updateMatrix();
      walls.setMatrixAt(wallIndex++, dummy.matrix);
    }
  });
  windows.count = windowIndex;
  doors.count = doorIndex;
  signs.count = signIndex;
  balconies.count = balconyIndex;
  walls.count = wallIndex;
  parent.add(windows, doors, signs, balconies, walls);
}

function addPalms(parent: THREE.Group, material: (color: string, metalness?: number, roughness?: number) => THREE.Material, compact: boolean) {
  const spots: Pt[] = [];
  for (const road of roads) {
    if (road.kind === 'service') continue;
    for (let i = 0; i < road.pts.length - 1; i += compact ? 2 : 1) {
      const a = road.pts[i];
      const b = road.pts[i + 1];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz) || 1;
      const side = road.kind === 'secondary' ? 4.6 : 3.2;
      const spot: Pt = [a[0] + -dz / len * side, a[1] + dx / len * side];
      if (Math.hypot(spot[0], spot[1] - 7) < 6) continue;
      spots.push(spot);
      if (spots.length > (compact ? 36 : 70)) break;
    }
  }
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.18, 2.4, 6), material('#8a6434'), spots.length);
  const crowns = new THREE.InstancedMesh(new THREE.SphereGeometry(0.7, 8, 6), material('#2f8a45'), spots.length);
  const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 6, 5), material('#d23b78'), Math.min(18, spots.length));
  const dummy = new THREE.Object3D();
  spots.forEach((spot, index) => {
    const y = groundHeight(spot[0], spot[1]);
    dummy.position.set(spot[0], y + 1.2, spot[1]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    trunks.setMatrixAt(index, dummy.matrix);
    dummy.position.y = y + 2.5;
    dummy.rotation.set(0, index, 0);
    dummy.updateMatrix();
    crowns.setMatrixAt(index, dummy.matrix);
    if (index < flowers.count) {
      dummy.position.set(spot[0] + 0.4, y + 1.3, spot[1]);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      flowers.setMatrixAt(index, dummy.matrix);
    }
  });
  parent.add(trunks, crowns, flowers);
}

function addBoulevardLights(parent: THREE.Group, compact: boolean) {
  const boulevard = roads.find(road => road.name === 'Boulevard Jean-Paul II' && road.pts.some(point => point[1] > -2 && point[1] < 30));
  if (!boulevard) return;
  const count = compact ? 14 : 24;
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 6, 6), new THREE.MeshBasicMaterial({color: '#ffe7a3'}), count);
  const colors = [new THREE.Color('#ffe08a'), new THREE.Color('#ff8f78'), new THREE.Color('#9ae7b8')];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const index = Math.min(boulevard.pts.length - 2, Math.floor(t * (boulevard.pts.length - 1)));
    const a = boulevard.pts[index];
    const b = boulevard.pts[index + 1];
    const local = t * (boulevard.pts.length - 1) - index;
    const x = a[0] + (b[0] - a[0]) * local;
    const z = a[1] + (b[1] - a[1]) * local;
    const sag = Math.sin(t * Math.PI) * 0.35;
    dummy.position.set(x + 2.2, 3.4 - sag, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bulbs.setMatrixAt(i, dummy.matrix);
    bulbs.setColorAt(i, colors[i % colors.length]);
  }
  if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
  parent.add(bulbs);
  const across = compact ? 10 : 16;
  const span = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 6), new THREE.MeshBasicMaterial({color: '#fff1b0'}), across);
  for (let i = 0; i < across; i++) {
    const t = i / (across - 1);
    dummy.position.set(-8 + t * 12, 4.3 - Math.sin(t * Math.PI) * 0.55, 2);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    span.setMatrixAt(i, dummy.matrix);
  }
  parent.add(span);
  const glow = new THREE.PointLight('#ffc98a', 0.9, 18, 2);
  glow.position.set(-3, 3.2, 14);
  parent.add(glow);
}

function addMarket(parent: THREE.Group, material: (color: string, metalness?: number, roughness?: number) => THREE.Material) {
  const spots = [6.5, 9.4, 12.2];
  const cloth = ['#c94b45', '#2f6d62', '#d2a24a'];
  spots.forEach((x, index) => {
    const z = 16;
    const stall = new THREE.Group();
    stall.position.set(x, groundHeight(x, z), z);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.85, 1.2), material('#efe4cf'));
    counter.position.y = 0.5;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.55, 4), material(cloth[index]));
    roof.position.y = 1.4;
    roof.rotation.y = Math.PI / 4;
    stall.add(counter, roof);
    parent.add(stall);
  });
}

function addYas(parent: THREE.Group, material: (color: string, metalness?: number, roughness?: number) => THREE.Material) {
  const yas = map.yas;
  if (!yas) return;
  const shop = new THREE.Group();
  const y = groundHeight(yas.x, yas.z);
  shop.position.set(yas.x, y, yas.z);
  const body = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 4), material('#f4efe4'));
  body.position.y = 1.6;
  const band = new THREE.Mesh(new THREE.BoxGeometry(6.1, 0.7, 4.1), material('#ffe14a', 0, 0.45));
  band.position.y = 2.6;
  shop.add(body, band);
  parent.add(shop);
}

function addChristmasPalm(parent: THREE.Group, material: (color: string, metalness?: number, roughness?: number) => THREE.Material) {
  const tree = new THREE.Group();
  tree.position.set(8.4, groundHeight(8.4, 4.2), 4.2);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.8, 6), material('#8a6434'));
  trunk.position.y = 1.4;
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), material('#217a3c'));
  crown.position.y = 2.9;
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({color: '#ffe08a'}));
  star.position.y = 3.7;
  tree.add(trunk, crown, star);
  parent.add(tree);
}

export function mapRoads() {
  return roads;
}

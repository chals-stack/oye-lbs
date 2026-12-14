import * as THREE from 'three';
import map from './data/lome-map.json';
import {LOME_SHIFT_X} from './lome-place';
import {groundHeight} from './terrain';

type Pt = [number, number];
type Road = {kind: string; name: string | null; pts: Pt[]};
type Building = {x: number; z: number; w: number; d: number; floors: number; name: string | null};

const roads = (map.roads as Road[]).map(road => ({
  ...road,
  pts: road.pts.map(point => [point[0] + LOME_SHIFT_X, point[1]] as Pt),
}));
const buildings = (map.buildings as Building[])
  .map(building => ({...building, x: building.x + LOME_SHIFT_X}))
  .filter(building => !(Math.abs(building.x) < 17 && building.z < 1.5 && building.z > -14));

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
  const forecourt = new THREE.Mesh(ribbon([[-18, 3.9], [16, 3.9]], 2.2), material('#3a4450', 0, 0.9));
  forecourt.receiveShadow = true;
  parent.add(forecourt);

  const shown = compact ? buildings.slice(0, 48) : buildings;
  const box = new THREE.BoxGeometry(1, 1, 1);
  const blocks = new THREE.InstancedMesh(box, material('#f3e2c8'), shown.length);
  const tileRoofs = new THREE.InstancedMesh(tileRoofGeometry(), material('#b5523a'), shown.length);
  const metalRoofs = new THREE.InstancedMesh(metalRoofGeometry(), material('#c5c9cc', 0.35, 0.45), shown.length);
  const bands = new THREE.InstancedMesh(box, material('#f4efe4'), shown.length);
  const shades = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 8), new THREE.MeshBasicMaterial({color: '#6a3a28', transparent: true, opacity: 0.18, depthWrite: false}), shown.length);
  const colors = [new THREE.Color('#f4e2c4'), new THREE.Color('#f2d15a'), new THREE.Color('#7fbfb0'), new THREE.Color('#e07a6a'), new THREE.Color('#f7efe2'), new THREE.Color('#6ea0c8'), new THREE.Color('#e7c4a8'), new THREE.Color('#dce7c8')];
  const bandColors = [new THREE.Color('#2f6d62'), new THREE.Color('#c94b45'), new THREE.Color('#214e86'), new THREE.Color('#f2d23a')];
  const dummy = new THREE.Object3D();
  let tileCount = 0;
  let metalCount = 0;
  shown.forEach((building, index) => {
    const y = groundHeight(building.x, building.z);
    const height = 2.4 + building.floors * 1.55;
    dummy.position.set(building.x, y + height / 2, building.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(building.w, height, building.d);
    dummy.updateMatrix();
    blocks.setMatrixAt(index, dummy.matrix);
    blocks.setColorAt(index, colors[index % colors.length]);
    dummy.position.y = y + height * 0.72;
    dummy.scale.set(building.w * 1.01, 0.22, building.d * 1.01);
    dummy.updateMatrix();
    bands.setMatrixAt(index, dummy.matrix);
    bands.setColorAt(index, bandColors[index % bandColors.length]);
    const metal = index % 3 === 0;
    dummy.position.y = y + height + 0.08;
    dummy.scale.set(building.w * 1.08, 1, building.d * 1.08);
    dummy.updateMatrix();
    if (metal) metalRoofs.setMatrixAt(metalCount++, dummy.matrix);
    else tileRoofs.setMatrixAt(tileCount++, dummy.matrix);
    dummy.position.set(building.x, y + 0.03, building.z);
    dummy.rotation.set(-Math.PI / 2, 0, 0);
    dummy.scale.set(building.w * 0.7, building.d * 0.7, 1);
    dummy.updateMatrix();
    shades.setMatrixAt(index, dummy.matrix);
  });
  tileRoofs.count = tileCount;
  metalRoofs.count = metalCount;
  for (const mesh of [blocks, tileRoofs, metalRoofs, bands, shades]) mesh.frustumCulled = false;
  if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true;
  if (bands.instanceColor) bands.instanceColor.needsUpdate = true;
  parent.add(blocks, tileRoofs, metalRoofs, bands, shades);
  addFacades(parent, shown, material, compact);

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

function tileRoofGeometry() {
  const slab = new THREE.BoxGeometry(1, 0.16, 1);
  slab.translate(0, 0.08, 0);
  const ridge = new THREE.BoxGeometry(1.02, 0.1, 0.16);
  ridge.translate(0, 0.2, 0);
  return merge([slab, ridge]);
}

function metalRoofGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const rib = new THREE.BoxGeometry(1, i % 2 === 0 ? 0.08 : 0.14, 0.12);
    rib.translate(0, 0.06, (i - 3) * 0.14);
    parts.push(rib);
  }
  return merge(parts);
}

function windowGeometry() {
  const glass = new THREE.BoxGeometry(0.46, 0.62, 0.04);
  const frame = new THREE.BoxGeometry(0.54, 0.7, 0.05);
  frame.translate(0, 0, -0.015);
  return merge([frame, glass]);
}

function addFacades(parent: THREE.Group, shown: Building[], material: (color: string, metalness?: number, roughness?: number) => THREE.Material, compact: boolean) {
  const windowCount = shown.length * (compact ? 6 : 10);
  const windows = new THREE.InstancedMesh(windowGeometry(), new THREE.MeshStandardMaterial({color: '#1c3344', roughness: 0.2, metalness: 0.2}), windowCount);
  const doors = new THREE.InstancedMesh(new THREE.BoxGeometry(.62, 1.15, .1), material('#5c3a28'), shown.length);
  const signs = new THREE.InstancedMesh(new THREE.BoxGeometry(1.3, .36, .08), material('#f2d23a', 0, .4), shown.length);
  const balconies = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, .08, .55), material('#efe6d4'), shown.length);
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, .28, .04), material('#c9844a'), shown.length);
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .85, .14), material('#efe4cf'), shown.length * 2);
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.16, 1.15, .16), material('#6d5038'), shown.length * 2);
  const dummy = new THREE.Object3D();
  let windowIndex = 0;
  let doorIndex = 0;
  let signIndex = 0;
  let balconyIndex = 0;
  let wallIndex = 0;
  let postIndex = 0;
  const signColors = [new THREE.Color('#f2d23a'), new THREE.Color('#c94b45'), new THREE.Color('#2f6d62'), new THREE.Color('#f7efe2'), new THREE.Color('#214e86')];
  shown.forEach((building, index) => {
    const y = groundHeight(building.x, building.z);
    const height = 2.4 + building.floors * 1.55;
    const faces = [
      {x: building.x, z: building.z + building.d / 2 + 0.06, rot: 0, along: building.w},
      {x: building.x + building.w / 2 + 0.06, z: building.z, rot: Math.PI / 2, along: building.d},
    ];
    for (const face of faces) {
      const columns = Math.min(compact ? 2 : 4, Math.max(2, Math.floor(face.along / 1.4)));
      const rows = building.floors > 1 ? 2 : 1;
      for (let row = 0; row < rows; row++) {
        for (let column = 0; column < columns && windowIndex < windows.count; column++) {
          const along = (column - (columns - 1) / 2) * Math.min(1.15, face.along / columns);
          const px = face.rot === 0 ? face.x + along : face.x;
          const pz = face.rot === 0 ? face.z : face.z + along;
          dummy.position.set(px, y + 1.35 + row * 1.35, pz);
          dummy.rotation.set(0, face.rot, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          windows.setMatrixAt(windowIndex++, dummy.matrix);
        }
      }
    }
    const faceZ = building.z + building.d / 2 + 0.08;
    dummy.position.set(building.x, y + 0.58, faceZ);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    doors.setMatrixAt(doorIndex++, dummy.matrix);
    if (Math.abs(building.z) < 36 && signIndex < signs.count) {
      dummy.position.set(building.x, y + Math.min(height - 0.35, 2.35), faceZ + 0.04);
      dummy.scale.set(Math.min(1.6, building.w * 0.42), 1, 1);
      dummy.updateMatrix();
      signs.setMatrixAt(signIndex, dummy.matrix);
      signs.setColorAt(signIndex, signColors[index % signColors.length]);
      signIndex++;
    }
    if (building.floors > 1 && balconyIndex < balconies.count) {
      dummy.position.set(building.x, y + 1.85, faceZ + 0.22);
      dummy.scale.set(Math.min(building.w * 0.72, 2.4), 1, 1);
      dummy.updateMatrix();
      balconies.setMatrixAt(balconyIndex, dummy.matrix);
      dummy.position.z += 0.24;
      dummy.position.y += 0.18;
      dummy.updateMatrix();
      rails.setMatrixAt(balconyIndex, dummy.matrix);
      balconyIndex++;
    }
    if (wallIndex + 1 < walls.count && Math.hypot(building.x, building.z) > 14) {
      const wallZ = faceZ + 1.15;
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(building.x - building.w * 0.34, y + 0.42, wallZ);
      dummy.scale.set(Math.max(0.8, building.w * 0.36), 1, 1);
      dummy.updateMatrix();
      walls.setMatrixAt(wallIndex++, dummy.matrix);
      dummy.position.x = building.x + building.w * 0.34;
      dummy.updateMatrix();
      walls.setMatrixAt(wallIndex++, dummy.matrix);
      if (postIndex + 1 < posts.count) {
        dummy.scale.set(1, 1, 1);
        dummy.position.set(building.x - 0.42, y + 0.55, wallZ);
        dummy.updateMatrix();
        posts.setMatrixAt(postIndex++, dummy.matrix);
        dummy.position.x = building.x + 0.42;
        dummy.updateMatrix();
        posts.setMatrixAt(postIndex++, dummy.matrix);
      }
    }
  });
  windows.count = windowIndex;
  doors.count = doorIndex;
  signs.count = signIndex;
  balconies.count = balconyIndex;
  rails.count = balconyIndex;
  walls.count = wallIndex;
  posts.count = postIndex;
  for (const mesh of [windows, doors, signs, balconies, rails, walls, posts]) mesh.frustumCulled = false;
  if (signs.instanceColor) signs.instanceColor.needsUpdate = true;
  parent.add(windows, doors, signs, balconies, rails, walls, posts);
  addShopNames(parent, shown);
}

const shopLabels = ['PHARMACIE', 'BOUTIQUE', 'CRÉDIT', 'COIFFURE', 'BOISSONS', 'ATELIER'];

function addShopNames(parent: THREE.Group, shown: Building[]) {
  const featured = shown
    .filter(building => Math.hypot(building.x, building.z) > 12 && Math.hypot(building.x + 4, building.z - 2) < 28)
    .slice(0, shopLabels.length);
  featured.forEach((building, index) => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = ['#f2d23a', '#c94b45', '#2f6d62', '#f7efe2', '#214e86', '#e07a6a'][index];
    ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = index === 1 || index === 2 || index === 4 ? '#fff8ea' : '#1a2430';
    ctx.font = '700 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(shopLabels[index], 256, 68);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const y = groundHeight(building.x, building.z);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(Math.min(2.4, building.w * 0.7), 0.48), new THREE.MeshBasicMaterial({map: texture}));
    sign.position.set(building.x, y + 2.95, building.z + building.d / 2 + 0.14);
    parent.add(sign);
  });
}

function palmCrownGeometry() {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const frond = new THREE.ConeGeometry(0.16, 1.35, 4);
    frond.translate(0, 0.45, 0);
    frond.rotateZ(1.05);
    frond.rotateY((i * Math.PI) / 3);
    parts.push(frond);
  }
  return merge(parts);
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
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.16, 2.6, 6), material('#8a6434'), spots.length);
  const crowns = new THREE.InstancedMesh(palmCrownGeometry(), material('#2f8a45'), spots.length);
  const flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 6, 5), material('#d23b78'), Math.min(18, spots.length));
  const dummy = new THREE.Object3D();
  spots.forEach((spot, index) => {
    const y = groundHeight(spot[0], spot[1]);
    dummy.position.set(spot[0], y + 1.3, spot[1]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    trunks.setMatrixAt(index, dummy.matrix);
    dummy.position.y = y + 2.55;
    dummy.rotation.set(0, index, 0);
    dummy.updateMatrix();
    crowns.setMatrixAt(index, dummy.matrix);
    if (index < flowers.count) {
      dummy.position.set(spot[0] + 0.35, y + 0.28, spot[1]);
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
  const near: Pt[] = [];
  for (let i = 0; i < boulevard.pts.length - 1; i++) {
    const a = boulevard.pts[i];
    const b = boulevard.pts[i + 1];
    for (let step = 0; step < 5; step++) {
      const t = step / 5;
      const point: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      if (point[1] > -6 && point[1] < 26) near.push(point);
    }
  }
  const poleCount = Math.min(compact ? 6 : 10, near.length);
  if (!poleCount) {
    const glow = new THREE.PointLight('#ffc98a', 0.9, 18, 2);
    glow.position.set(-6, 3.2, 4);
    parent.add(glow);
    return;
  }
  const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.08, 3.2, 6), new THREE.MeshStandardMaterial({color: '#3a4044', roughness: 0.6}), poleCount);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({color: '#ffe7a3'}), poleCount);
  let placedPoles = 0;
  for (let i = 0; i < near.length && placedPoles < poleCount; i++) {
    const point = near[i];
    if (Math.hypot(point[0], point[1] - 7) < 5) continue;
    dummy.position.set(point[0] + 4.6, groundHeight(point[0], point[1]) + 1.6, point[1]);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    poles.setMatrixAt(placedPoles, dummy.matrix);
    dummy.position.y += 1.7;
    dummy.updateMatrix();
    heads.setMatrixAt(placedPoles, dummy.matrix);
    placedPoles++;
  }
  poles.count = placedPoles;
  heads.count = placedPoles;
  poles.frustumCulled = false;
  heads.frustumCulled = false;
  parent.add(poles, heads);
  const crossings = compact ? 2 : 4;
  for (let spanIndex = 0; spanIndex < crossings; spanIndex++) {
    const point = near[Math.min(near.length - 1, spanIndex)];
    const cable = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshBasicMaterial({color: '#fff1b0'}), 8);
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      dummy.position.set(point[0] - 3.2 + t * 6.4, 4.4 - Math.sin(t * Math.PI) * 0.45, point[1]);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      cable.setMatrixAt(i, dummy.matrix);
      cable.setColorAt(i, colors[i % colors.length]);
    }
    if (cable.instanceColor) cable.instanceColor.needsUpdate = true;
    cable.frustumCulled = false;
    parent.add(cable);
  }
  const glow = new THREE.PointLight('#ffc98a', 0.9, 18, 2);
  glow.position.set(-6, 3.2, 4);
  parent.add(glow);
}

function addMarket(parent: THREE.Group, material: (color: string, metalness?: number, roughness?: number) => THREE.Material) {
  const spots: Pt[] = [[-4.4, 12.5], [-3.2, 16.2], [-2.2, 20.4], [9.2, 14.5], [11.6, 17.2], [13.4, 12.8]];
  const cloth = ['#c94b45', '#2f6d62', '#d2a24a', '#214e86', '#e07a6a', '#f2d23a'];
  spots.forEach(([x, z], index) => {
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
  const x = yas.x + LOME_SHIFT_X;
  const y = groundHeight(x, yas.z);
  shop.position.set(x, y, yas.z);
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
  const crown = new THREE.Mesh(palmCrownGeometry(), material('#217a3c'));
  crown.position.y = 2.7;
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({color: '#ffe08a'}));
  star.position.y = 3.7;
  tree.add(trunk, crown, star);
  parent.add(tree);
}

export function mapRoads() {
  return roads;
}

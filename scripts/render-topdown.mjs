// Control drawing of world/lbs-world.json. North is up. This is not the game camera.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const world = JSON.parse(fs.readFileSync(path.join(root, 'world', 'lbs-world.json'), 'utf8'));
const view = {minX: -80, maxX: 80, minZ: -30, maxZ: 90};
const pad = 36;
const scale = 7;
const width = Math.round((view.maxX - view.minX) * scale + pad * 2);
const height = Math.round((view.maxZ - view.minZ) * scale + pad * 2);

function project(x, z) {
  return [round(pad + (x - view.minX) * scale), round(pad + (z - view.minZ) * scale)];
}
function round(n) {
  return Math.round(n * 10) / 10;
}
function pathOf(points, close = false) {
  const cmds = points.map(([x, z], index) => {
    const [sx, sy] = project(x, z);
    return `${index === 0 ? 'M' : 'L'}${sx} ${sy}`;
  });
  if (close) cmds.push('Z');
  return cmds.join(' ');
}
function inView(points) {
  return points.some(([x, z]) => x >= view.minX - 20 && x <= view.maxX + 20 && z >= view.minZ - 20 && z <= view.maxZ + 20);
}

const parts = [];
parts.push(`<?xml version="1.0" encoding="UTF-8"?>`);
parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`);
parts.push(`<rect width="100%" height="100%" fill="#f4efe4"/>`);
parts.push(`<defs><marker id="arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0 0 L6 3 L0 6 Z" fill="#f2d23a"/></marker></defs>`);
parts.push(`<g fill="none" stroke-linecap="round" stroke-linejoin="round">`);
for (const edge of world.edges) {
  if (!inView(edge.polyline) || edge.surface === 'asphalt' || edge.surface === 'paved') continue;
  const color = edge.surface === 'sand' ? '#d7b56a' : '#c4b59a';
  parts.push(`<path d="${pathOf(edge.polyline)}" stroke="${color}" stroke-width="${Math.max(2, (edge.carriagewayM || 4) * scale * 0.45)}"/>`);
}
for (const edge of world.edges) {
  if (!inView(edge.polyline) || (edge.surface !== 'asphalt' && edge.surface !== 'paved')) continue;
  parts.push(`<path d="${pathOf(edge.polyline)}" stroke="#3c4650" stroke-width="${Math.max(3, (edge.carriagewayM || 6) * scale * 0.35)}"/>`);
}
parts.push(`</g>`);
for (const building of world.buildings) {
  if (!inView(building.polygon)) continue;
  const lbs = typeof building.osmId === 'number' && building.osmId >= 1333673850 && building.osmId <= 1333673866;
  parts.push(`<path d="${pathOf(building.polygon, true)}" fill="${lbs ? '#f3e2c8' : '#efe6d4'}" stroke="${lbs ? '#a94d36' : '#c4b59a'}" stroke-width="${lbs ? 1.4 : 0.6}"/>`);
}
const campus = world.masks.campus.polygon;
const parking = world.masks.parking.polygon;
parts.push(`<path d="${pathOf(campus, true)}" fill="rgba(47,109,98,0.16)" stroke="#2f6d62" stroke-width="1.5" stroke-dasharray="5 4"/>`);
parts.push(`<path d="${pathOf(parking, true)}" fill="rgba(242,210,58,0.85)" stroke="#214e86" stroke-width="1.4"/>`);
const door = world.entrances.pedestrian;
const [dx, dy] = project(door.x, door.z);
parts.push(`<circle cx="${dx}" cy="${dy}" r="4.5" fill="#214e86"/>`);
for (const edge of world.edges) {
  if (edge.osmWay !== 578614282 && edge.osmWay !== 447590199) continue;
  if (edge.polyline.length < 2 || !inView(edge.polyline)) continue;
  const a = edge.polyline[0];
  const b = edge.polyline[Math.min(edge.polyline.length - 1, 1)];
  const [x1, y1] = project(a[0], a[1]);
  const [x2, y2] = project(b[0], b[1]);
  parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#f2d23a" stroke-width="1.2" marker-end="url(#arrow)"/>`);
}
const [px, py] = project(parking[0][0], parking[0][1]);
parts.push(`<text x="${px + 8}" y="${py}" font-family="DejaVu Sans, sans-serif" font-size="13" fill="#214e86">Parking 227967957</text>`);
parts.push(`<text x="${dx + 8}" y="${dy - 6}" font-family="DejaVu Sans, sans-serif" font-size="13" fill="#214e86">Entrée ouest</text>`);
parts.push(`<text x="${pad}" y="24" font-family="DejaVu Sans, sans-serif" font-size="18" fill="#173f57">LBS — contrôle top-down (nord en haut)</text>`);
parts.push(`<text x="${pad}" y="${height - 16}" font-family="DejaVu Sans, sans-serif" font-size="12" fill="#173f57">© OpenStreetMap contributors — x = est, z = −nord, 1 u = 1 m. Dessin de contrôle, pas la caméra du jeu.</text>`);
const [sx, sy] = project(view.minX + 8, view.maxZ - 8);
parts.push(`<line x1="${sx}" y1="${sy}" x2="${sx + 20 * scale}" y2="${sy}" stroke="#173f57" stroke-width="2"/>`);
parts.push(`<text x="${sx}" y="${sy - 6}" font-family="DejaVu Sans, sans-serif" font-size="12" fill="#173f57">20 m</text>`);
const [nx, ny] = project(view.maxX - 12, view.minZ + 14);
parts.push(`<line x1="${nx}" y1="${ny}" x2="${nx}" y2="${ny - 28}" stroke="#173f57" stroke-width="2"/>`);
parts.push(`<path d="M${nx} ${ny - 34} L${nx - 5} ${ny - 24} L${nx + 5} ${ny - 24} Z" fill="#173f57"/>`);
parts.push(`<text x="${nx + 8}" y="${ny - 22}" font-family="DejaVu Sans, sans-serif" font-size="14" fill="#173f57">N</text>`);
parts.push(`</svg>`);
const svg = `${parts.join('\n')}\n`;
const svgPath = path.join(root, 'world', 'preview', 'lbs-topdown.svg');
const pngPath = path.join(root, 'world', 'preview', 'lbs-topdown.png');
const check = process.argv.includes('--check');
if (check) {
  const disk = fs.readFileSync(svgPath, 'utf8');
  if (disk !== svg) {
    console.error('world/preview/lbs-topdown.svg is stale. Run npm run world:render');
    process.exit(1);
  }
  if (!disk.includes('© OpenStreetMap contributors') || !disk.includes('227967957')) {
    console.error('top-down drawing is missing attribution or the parking way');
    process.exit(1);
  }
  console.log('ok svg');
} else {
  fs.mkdirSync(path.dirname(svgPath), {recursive: true});
  fs.writeFileSync(svgPath, svg);
  await sharp(Buffer.from(svg)).png().toFile(pngPath);
  console.log(svgPath);
}

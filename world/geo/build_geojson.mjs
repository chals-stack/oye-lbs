// Convert raw Overpass JSON into GeoJSON + local metric frame. Usage: node build_geojson.mjs
import fs from 'node:fs';
const ORIGIN = {lat: 6.1636914, lon: 1.2347113}; // Google Maps listing point (see docs/lbs-reference.md)
const LBS_OSM = {lat: 6.1636248, lon: 1.2346404}; // OSM node 11151927642 amenity=school name=LBS
const kx = 111320 * Math.cos(ORIGIN.lat * Math.PI / 180), ky = 110574;
export const toLocal = (lon, lat) => [Number(((lon - ORIGIN.lon) * kx).toFixed(2)), Number(((lat - ORIGIN.lat) * ky).toFixed(2))]; // [east_m, north_m]
const read = f => JSON.parse(fs.readFileSync(new URL(f, import.meta.url)));
const hw = read('raw_highways.json'), bl = read('raw_buildings.json'), am = read('raw_amenities.json');
const ll = g => g.map(p => [p.lon, p.lat]);
const feat = (geometry, properties) => ({type: 'Feature', properties, geometry});
function ways(src, pred) {
  return src.elements.filter(e => e.type === 'way' && e.geometry && pred(e)).map(e => {
    const coords = ll(e.geometry);
    const closed = coords.length > 3 && coords[0][0] === coords.at(-1)[0] && coords[0][1] === coords.at(-1)[1];
    return {e, coords, closed};
  });
}
const fc = features => ({type: 'FeatureCollection', features});
const out = (name, features) => fs.writeFileSync(new URL(name, import.meta.url), JSON.stringify(fc(features)));
const roadTypes = new Set(['motorway','trunk','primary','secondary','tertiary','unclassified','residential','service','living_street','road','track']);
const roads = ways(hw, ({tags}) => roadTypes.has(tags.highway)).map(({e, coords}) => feat({type: 'LineString', coordinates: coords}, {osm_id: e.id, ...e.tags}));
const foot = ways(hw, ({tags}) => ['footway','path','pedestrian','steps','cycleway','corridor'].includes(tags.highway)).map(({e, coords}) => feat({type: 'LineString', coordinates: coords}, {osm_id: e.id, ...e.tags}));
out('roads.geojson', roads); out('footways.geojson', foot);
const blds = [];
for (const e of bl.elements) {
  if (e.type === 'way' && e.geometry) { const c = ll(e.geometry); if (c.length >= 4) blds.push(feat({type: 'Polygon', coordinates: [c]}, {osm_id: e.id, ...e.tags})); }
  if (e.type === 'relation' && e.members) {
    const outer = e.members.filter(m => m.role === 'outer' && m.geometry).map(m => ll(m.geometry));
    for (const c of outer) if (c.length >= 4) blds.push(feat({type: 'Polygon', coordinates: [c]}, {osm_id: 'r' + e.id, ...e.tags}));
  }
}
out('buildings.geojson', blds);
const pois = [], areas = [], barriers = [];
for (const e of am.elements) {
  const t = e.tags || {};
  if (e.type === 'node') { pois.push(feat({type: 'Point', coordinates: [e.lon, e.lat]}, {osm_id: e.id, ...t})); continue; }
  if (e.type === 'way' && e.geometry) {
    const c = ll(e.geometry);
    const closed = c.length > 3 && c[0][0] === c.at(-1)[0] && c[0][1] === c.at(-1)[1];
    const f = feat(closed && !t.barrier ? {type: 'Polygon', coordinates: [c]} : {type: 'LineString', coordinates: c}, {osm_id: e.id, ...t});
    (t.barrier ? barriers : areas).push(f);
  }
}
out('pois.geojson', pois); out('areas_landuse_amenity.geojson', areas); out('barriers.geojson', barriers);
fs.writeFileSync(new URL('frame.json', import.meta.url), JSON.stringify({origin: ORIGIN, lbsOsmNode: LBS_OSM, axes: 'local metres: x=east, y=north (game z = -north suggested)', formula: 'east=(lon-lon0)*111320*cos(lat0), north=(lat-lat0)*110574'}, null, 1));
// local-metre versions for the game pipeline
const toL = g => ({...g, coordinates: g.type==='Point'? toLocal(...g.coordinates) : g.type==='LineString'? g.coordinates.map(p=>toLocal(...p)) : g.coordinates.map(r=>r.map(p=>toLocal(...p)))});
for (const [name, list] of Object.entries({roads, footways: foot, buildings: blds, pois, areas, barriers})) {
  fs.writeFileSync(new URL('local_' + name + '.json', import.meta.url), JSON.stringify(fc(list.map(f => ({...f, geometry: toL(f.geometry)})))));
}
console.log({roads: roads.length, footways: foot.length, buildings: blds.length, pois: pois.length, areas: areas.length, barriers: barriers.length});

import fs from 'node:fs';
const r=f=>JSON.parse(fs.readFileSync(new URL(f,import.meta.url))).features;
const roads=r('local_roads.json'), b=r('local_buildings.json');
const clip=c=>c.filter(p=>Math.hypot(p[0],p[1])<150).map(p=>p.map(Math.round));
for(const f of roads){const c=clip(f.geometry.coordinates);const d=f.geometry.coordinates.some(p=>Math.hypot(p[0],p[1])<110);if(!d)continue;console.log(f.properties.osm_id,f.properties.highway,f.properties.name||'',f.properties.oneway||'',f.properties.surface||'',JSON.stringify(c));}
const main=b.find(f=>f.properties.osm_id==1333673863);console.log('main building polygon (local m)',JSON.stringify(main.geometry.coordinates[0]));
const sec=b.find(f=>f.properties.osm_id==1333673857);console.log('second',JSON.stringify(sec.geometry.coordinates[0]));

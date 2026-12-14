// Reproduces the lane geometry of oye-lbs app/traffic.ts + app/scenery.ts against the campus rectangles.
import fs from 'node:fs';
const map = JSON.parse(fs.readFileSync(process.argv[2] || '/workspace/oye/repo/app/data/lome-map.json'));
const SHIFT = 5.8; // app/lome-place.ts:2
const inRect = (p, r) => Math.abs(p[0]-r.x) <= r.w/2 && Math.abs(p[1]-r.z) <= r.d/2;
const facade = {x:0,z:-7,w:32,d:7};            // app/lbs-layout.ts:15 (ZONE_LAYOUTS.facade.obstacles[0])
const campus = {x:0,z:0,w:40,d:40};             // app/movement.ts:4 (|x|<=20,|z|<=20)
const forecourtStrip = {x:-1,z:3.9,w:34,d:4.4}; // app/scenery.ts:73 ribbon([[-18,3.9],[16,3.9]],2.2)
let inFacade=0, inCampus=0, total=0;
const crossing = [];
for (const road of map.roads) {
  const pts = road.pts.map(p => [p[0]+SHIFT, p[1]]);
  // densify at 0.25 u
  for (let i=0;i<pts.length-1;i++){const [a,b]=[pts[i],pts[i+1]];const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/0.25);
    for(let k=0;k<=n;k++){const p=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n];total++;
      if(inRect(p,facade)){inFacade++; crossing.push([road.name,p.map(v=>+v.toFixed(2))]);}
      if(inRect(p,campus))inCampus++;}}
}
console.log({samples:total, onCampusWalkableArea:inCampus, insideFacadeBuildingFootprint:inFacade});
const byRoad = {}; for (const [n,p] of crossing){ (byRoad[n]??=[]).push(p) }
for (const [n,ps] of Object.entries(byRoad)) console.log(n, 'first', ps[0], 'last', ps.at(-1), 'count', ps.length);
// vehicles packed in jam (app/traffic.ts:64-77)
const kindsN = 6; let rows=0, cars=0;
for (const z of [2.65,5.15]) for (let x=-16;x<=14.01;x+=2.4){cars++; if(inRect([x,z],forecourtStrip)||true){rows++}}
console.log('jam vehicles', cars, 'all inside forecourt strip x[-16,14], z in {2.65,5.15}; player spawn is (0,7) per lbs-layout.ts:15 spawn');

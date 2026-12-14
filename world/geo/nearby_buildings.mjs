import fs from 'node:fs';
const b = JSON.parse(fs.readFileSync(new URL('local_buildings.json', import.meta.url))).features;
function mbr(ring){ // min-area rotated rectangle by brute force angle
  let best=null;
  for(let a=0;a<180;a+=1){const r=a*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;
    for(const p of ring){const x=p[0]*c+p[1]*s,y=-p[0]*s+p[1]*c;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
    const area=(x1-x0)*(y1-y0); if(!best||area<best.area)best={area,a,w:x1-x0,h:y1-y0};}
  return best;}
const area=r=>Math.abs(r.reduce((s,p,i,a)=>{const q=a[(i+1)%a.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2);
const out=b.map(f=>{const r=f.geometry.coordinates[0];const c=r.reduce((s,p)=>[s[0]+p[0]/r.length,s[1]+p[1]/r.length],[0,0]);const m=mbr(r);return {id:f.properties.osm_id,levels:f.properties['building:levels'],c:c.map(Math.round),area:Math.round(area(r)),long:Math.max(m.w,m.h).toFixed(1),short:Math.min(m.w,m.h).toFixed(1),axisDeg:(m.w>=m.h?m.a:(m.a+90)%180),d:Math.hypot(c[0],c[1])};}).sort((a,b)=>a.d-b.d);
for(const o of out.slice(0,16))console.log(JSON.stringify(o));
const hist={};for(const o of out.filter(o=>o.d<250)){const k=Math.round(o.axisDeg/15)*15%180;hist[k]=(hist[k]||0)+1}console.log('orientation histogram (deg from east, <250m)',hist);

'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useI18n} from '../i18n/provider';
import {formatNumber} from '../i18n/locale';
import {play} from '../audio';
import {recordStars} from './round';
import {armCountdown, type ShellPhase} from './countdown';

type Phase='ready'|'playing'|'paused'|'over';
type RoadObject={id:number;lane:number;y:number;type:'car'|'pothole'|'coin';color:string;hit?:boolean};
type Run={lane:number;target:number;objects:RoadObject[];time:number;score:number;lives:number;spawn:number;speed:number;phase:Phase;rewarded:boolean};
const carColors=['#d9574f','#e6c269','#397b70','#e9e4d8','#516982'];
const FINISH_SECONDS=35;
const SCORE_TARGET=5600;

export default function LomeRide({onBack,onReward,onResult}:{onBack:()=>void;onReward:(score:number)=>void;onResult:(score:number)=>void}){
 const {t,locale}=useI18n();
 const districts=useRef(t.ride.districts);
 const canvas=useRef<HTMLCanvasElement>(null),run=useRef<Run>({lane:1,target:1,objects:[],time:0,score:0,lives:3,spawn:0,speed:.38,phase:'ready',rewarded:false}),touchX=useRef(0);
 const [phase,setPhase]=useState<Phase>('ready'),[score,setScore]=useState(0),[lives,setLives]=useState(3),[district,setDistrict]=useState(t.ride.districts[0]),[seconds,setSeconds]=useState(FINISH_SECONDS);
 const [shell,setShell]=useState<ShellPhase>('intro'),[count,setCount]=useState(3);
 const cancelCount=useRef<(() => void)|undefined>(undefined);
 const reward=useRef(onReward);
 const result=useRef(onResult);
 useEffect(()=>{reward.current=onReward;result.current=onResult; districts.current=t.ride.districts;},[onReward,onResult,t]);
 const sync=useCallback(()=>{const g=run.current;setPhase(g.phase);setScore(Math.floor(g.score));setLives(g.lives);setDistrict(districts.current[Math.floor(g.time/7)%districts.current.length]);setSeconds(Math.max(0,Math.ceil(FINISH_SECONDS-g.time)));},[]);
 const start=useCallback(()=>{run.current={lane:1,target:1,objects:[],time:0,score:0,lives:3,spawn:0,speed:.38,phase:'playing',rewarded:false};sync();},[sync]);
 const steer=useCallback((direction:number)=>{const g=run.current;if(g.phase!=='playing')return;g.target=Math.max(0,Math.min(2,g.target+direction));},[]);
 const begin=useCallback(()=>{cancelCount.current?.();cancelCount.current=armCountdown(setCount,setShell,()=>start());},[start]);
 const togglePause=useCallback(()=>{const g=run.current;if(g.phase==='playing')g.phase='paused';else if(g.phase==='paused')g.phase='playing';sync();},[sync]);
 useEffect(()=>{
  function key(e:KeyboardEvent){
   if(e.repeat||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;
   if(['arrowleft','q','a'].includes(e.key.toLowerCase())){e.preventDefault();steer(-1);}
   if(['arrowright','d'].includes(e.key.toLowerCase())){e.preventDefault();steer(1);}
   if(e.code==='Space'&&e.target instanceof HTMLElement&&e.target.tagName!=='BUTTON'){e.preventDefault();togglePause();}
   if(e.key.toLowerCase()==='r')begin();
  }
  function pauseOnBackground(){if(document.hidden&&run.current.phase==='playing'){run.current.phase='paused';sync();}}
  window.addEventListener('keydown',key);document.addEventListener('visibilitychange',pauseOnBackground);
  return()=>{window.removeEventListener('keydown',key);document.removeEventListener('visibilitychange',pauseOnBackground);};
 },[steer,togglePause,begin,sync]);
 useEffect(()=>{const c=canvas.current!;let frame=0,last=performance.now(),nextId=1,lastUi=0;const ctx=c.getContext('2d')!;
  function resize(){const box=c.getBoundingClientRect(),dpr=Math.min(devicePixelRatio,2);c.width=Math.round(box.width*dpr);c.height=Math.round(box.height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}const observer=new ResizeObserver(resize);observer.observe(c);resize();
  function roadX(lane:number,y:number,w:number){const top=w*.18,bottom=w*.36,half=top+(bottom-top)*y;return w/2-half+(lane+.5)*(half*2/3);}
  function spawn(){
   const g=run.current;
   const coin=g.time<2||Math.random()<.32;
   const type=coin?'coin':Math.random()<.35?'pothole':'car';
   const lane=g.time<2?1:Math.floor(Math.random()*3);
   g.objects.push({id:nextId++,lane,y:-.12,type,color:carColors[Math.floor(Math.random()*carColors.length)]});
  }
  function update(dt:number){
   const g=run.current;
   if(g.phase!=='playing')return;
   g.time=Math.min(FINISH_SECONDS,g.time+dt);
   g.speed=Math.min(.64,.36+g.time*.008);
   g.score+=dt*90*(1+g.speed);
   g.lane+=(g.target-g.lane)*Math.min(1,dt*16);
   g.spawn-=dt;
   if(g.spawn<=0){spawn();g.spawn=Math.max(.72,1.22-g.time*.012);}
   for(const object of g.objects){
    object.y+=dt*g.speed;
    if(object.hit||object.y<=.77||object.y>=.91||Math.abs(g.lane-object.lane)>=.42)continue;
    object.hit=true;
    if(object.type==='coin'){g.score+=300;play('gift');}
    else{
     play('hit');
     g.lives--;
     if(g.lives===0)break;
    }
   }
   g.objects=g.objects.filter(object=>object.y<1.2&&!object.hit);
   if(g.lives===0||g.time===FINISH_SECONDS){
    g.phase='over';
    result.current(Math.floor(g.score));
    if(g.time===FINISH_SECONDS&&g.lives>0&&g.score>=SCORE_TARGET&&!g.rewarded){
     g.rewarded=true;
     play('win');
     reward.current(Math.floor(g.score));
    }
    sync();
   }
  }
  function building(x:number,y:number,w:number,h:number,color:string){ctx.fillStyle='rgba(0,0,0,.2)';ctx.fillRect(x+5,y+5,w,h);ctx.fillStyle=color;ctx.fillRect(x,y,w,h);ctx.fillStyle='#f0d794';for(let wy=y+12;wy<y+h-5;wy+=18)for(let wx=x+8;wx<x+w-5;wx+=16)ctx.fillRect(wx,wy,6,7);}
  function roadDetails(w:number,h:number,time:number){
   ctx.save();ctx.strokeStyle='#d9d1bb';ctx.lineCap='round';
   for(let i=0;i<15;i++){
    const depth=((i/15+time*.17)%1),y=depth*depth*h;
    const lane=i%3,x=roadX(lane,depth,w)+(i%2?12:-15)*depth;
    ctx.globalAlpha=.08+depth*.12;ctx.lineWidth=1+depth*2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+7*depth,y+8+depth*18);ctx.stroke();
   }
   ctx.globalAlpha=.65;ctx.strokeStyle='#e7d8ad';
   for(let lane=1;lane<3;lane++)for(let i=0;i<9;i++){
    const depth=(i/9+time*.24)%1,y=depth*depth*h;
    const x=roadX(lane-.5,depth,w);ctx.lineWidth=1+depth*3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+5+depth*22);ctx.stroke();
   }
   ctx.restore();
  }
  function drawBike(x:number,y:number,lean:number){
   ctx.save();ctx.translate(x,y);ctx.rotate(lean);
   ctx.fillStyle='#08131766';ctx.beginPath();ctx.ellipse(5,27,36,17,0,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#10191d';ctx.fillRect(-11,-12,22,52);ctx.beginPath();ctx.ellipse(0,35,12,15,0,0,Math.PI*2);ctx.fill();
   const metal=ctx.createLinearGradient(-20,0,20,0);metal.addColorStop(0,'#738b8d');metal.addColorStop(.5,'#e0dfd4');metal.addColorStop(1,'#526d70');
   ctx.strokeStyle=metal;ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-28,-16);ctx.lineTo(-13,-13);ctx.moveTo(28,-16);ctx.lineTo(13,-13);ctx.moveTo(-17,13);ctx.lineTo(-30,24);ctx.moveTo(17,13);ctx.lineTo(30,24);ctx.stroke();
   ctx.fillStyle='#711d26';ctx.beginPath();ctx.moveTo(-16,-17);ctx.lineTo(16,-17);ctx.lineTo(19,23);ctx.lineTo(-19,23);ctx.closePath();ctx.fill();
   const coat=ctx.createLinearGradient(-19,-28,19,13);coat.addColorStop(0,'#f57f5c');coat.addColorStop(.6,'#c63d3f');coat.addColorStop(1,'#762a31');
   ctx.fillStyle=coat;ctx.beginPath();ctx.moveTo(-13,-29);ctx.quadraticCurveTo(0,-38,13,-29);ctx.lineTo(21,10);ctx.quadraticCurveTo(0,20,-21,10);ctx.closePath();ctx.fill();
   ctx.fillStyle='#efc192';ctx.beginPath();ctx.arc(0,-34,10,0,Math.PI*2);ctx.fill();
   ctx.fillStyle='#263842';ctx.beginPath();ctx.arc(0,-39,12,Math.PI,0);ctx.lineTo(12,-35);ctx.lineTo(-12,-35);ctx.closePath();ctx.fill();
   ctx.strokeStyle='#f1d79c';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-9,-35);ctx.lineTo(9,-35);ctx.stroke();
   ctx.fillStyle='#ffe4a1';ctx.fillRect(-12,22,7,4);ctx.fillRect(5,22,7,4);
   ctx.fillStyle='#d43b34';ctx.shadowColor='#ff4a38';ctx.shadowBlur=10;ctx.fillRect(-5,13,10,6);ctx.restore();
  }
  function draw(){const box=c.getBoundingClientRect(),w=box.width,h=box.height,g=run.current,zone=Math.min(districts.current.length-1,Math.floor(g.time/7));const sky=ctx.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#92c8d4');sky.addColorStop(1,'#e8c79e');ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
   if(zone===0){ctx.fillStyle='#2b8daf';ctx.fillRect(0,h*.42,w*.22,h*.58);ctx.strokeStyle='#d8f3f8';for(let i=0;i<5;i++){ctx.beginPath();ctx.moveTo(0,h*(.52+i*.1));ctx.lineTo(w*.18,h*(.49+i*.1));ctx.stroke();}}
   for(let i=0;i<7;i++){const side=i%2,x=side?w*.78+(i%3)*w*.07:(i%3)*w*.07,y=h*.18+(i%3)*h*.09;building(x,y,w*.075,h*.22+(i%2)*h*.12,['#b96a4e','#d5b889','#747e85'][i%3]);}
   const road=ctx.createLinearGradient(0,0,0,h);road.addColorStop(0,'#4b4a47');road.addColorStop(1,'#252827');ctx.fillStyle=road;ctx.beginPath();ctx.moveTo(w*.32,0);ctx.lineTo(w*.68,0);ctx.lineTo(w*.88,h);ctx.lineTo(w*.12,h);ctx.closePath();ctx.fill();ctx.strokeStyle='#f3e9ce';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(w*.32,0);ctx.lineTo(w*.12,h);ctx.moveTo(w*.68,0);ctx.lineTo(w*.88,h);ctx.stroke();
   roadDetails(w,h,g.time);ctx.setLineDash([22,24]);ctx.lineWidth=2;for(let lane=1;lane<3;lane++){ctx.beginPath();ctx.moveTo(roadX(lane-.5,0,w),0);ctx.lineTo(roadX(lane-.5,1,w),h);ctx.stroke();}ctx.setLineDash([]);
   for(const o of [...g.objects].sort((a,b)=>a.y-b.y)){const x=roadX(o.lane,o.y,w),y=o.y*h,scale=.35+o.y*.8;if(o.type==='coin'){ctx.fillStyle='#f2c85c';ctx.beginPath();ctx.arc(x,y,15*scale,0,Math.PI*2);ctx.fill();ctx.fillStyle='#7e5a16';ctx.font=`${14*scale}px sans-serif`;ctx.textAlign='center';ctx.fillText('₣',x,y+5*scale);}else if(o.type==='pothole'){ctx.fillStyle='#111';ctx.beginPath();ctx.ellipse(x,y,25*scale,11*scale,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#716b61';ctx.stroke();}else{ctx.fillStyle=o.color;ctx.fillRect(x-18*scale,y-30*scale,36*scale,60*scale);ctx.fillStyle='#18252c';ctx.fillRect(x-13*scale,y-20*scale,26*scale,17*scale);ctx.fillStyle='#ffce75';ctx.fillRect(x-13*scale,y+21*scale,7*scale,4*scale);ctx.fillRect(x+6*scale,y+21*scale,7*scale,4*scale);}}
   drawBike(roadX(g.lane,.88,w),h*.84,(g.target-g.lane)*-.22);
   const grad=ctx.createLinearGradient(0,0,0,70);grad.addColorStop(0,'rgba(10,22,26,.88)');grad.addColorStop(1,'rgba(10,22,26,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,w,75);ctx.fillStyle='#fff';ctx.font='800 20px sans-serif';ctx.textAlign='center';ctx.fillText(districts.current[zone] ?? '',w/2,30);ctx.font='700 14px sans-serif';ctx.fillStyle='#f2c66d';ctx.fillText(`${Math.floor(g.score)} pts  ·  ${'●'.repeat(g.lives)}${'○'.repeat(3-g.lives)}`,w/2,53);
  }
  function loop(now:number){let remaining=Math.min(.12,Math.max(0,(now-last)/1000));last=now;while(remaining>0){const dt=Math.min(.025,remaining);update(dt);remaining-=dt;}draw();if(now-lastUi>120){lastUi=now;sync();}frame=requestAnimationFrame(loop);}frame=requestAnimationFrame(loop);return()=>{cancelAnimationFrame(frame);observer.disconnect();};},[sync]);
 const rideStars=phase==='over'?recordStars('ride',score):0;
 return <section className="mini-game ride-game"><header className="mini-game-header"><button className="mini-back" onClick={onBack}>{t.arcade.back}</button><div><p className="eyebrow">{t.ride.eyebrow}</p><h2>{t.games.ride.title}</h2></div><button className="mini-restart" onClick={begin}>{t.arcade.replay}</button></header><div className="ride-stage"><canvas ref={canvas} aria-label={t.ride.canvas} onPointerDown={e=>{touchX.current=e.clientX}} onPointerUp={e=>{const delta=e.clientX-touchX.current;if(Math.abs(delta)>24)steer(delta>0?1:-1);}}/>
  {shell==='intro'&&<div className="ride-overlay"><p className="eyebrow">{t.round.rules}</p><h3>{t.ride.title}</h3><p>{t.ride.help}</p><button onClick={begin}>{t.round.play}</button></div>}
  {shell==='count'&&<div className="ride-overlay"><p className="round-count" role="status" aria-label={t.round.countdown}>{count}</p></div>}
  {phase==='over'&&<div className="ride-overlay" role="region" aria-label={t.round.results}>
    <p className="star-row" aria-label={t.round.stars(rideStars)}><b>{'★'.repeat(rideStars)}</b><span>{'☆'.repeat(3-rideStars)}</span></p>
    <span className="mini-kicker">{lives?t.ride.finish:t.ride.noLives}</span>
    <h3>{t.ride.points(formatNumber(locale, score))}</h3>
    <p>{lives&&score>=SCORE_TARGET?t.ride.won:t.ride.lost}</p>
    <button onClick={begin}>{t.round.again}</button>
  </div>}
  {phase==='paused'&&<div className="ride-overlay"><h3>{t.ride.pause}</h3><button onClick={togglePause}>{t.ride.resume}</button></div>}
  <div className="ride-hud"><span>{district}</span><strong>{score}/{formatNumber(locale,SCORE_TARGET)} pts · {seconds}s</strong><span aria-label={t.ride.lives(lives)}>{'●'.repeat(lives)}{'○'.repeat(3-lives)}</span></div>
  <div className="ride-controls"><button aria-label={t.ride.left} onClick={()=>steer(-1)}>←</button><button aria-label={phase==='paused'?t.ride.resumeRace:t.ride.pause} onClick={togglePause}>{phase==='paused'?'▶':'Ⅱ'}</button><button aria-label={t.ride.right} onClick={()=>steer(1)}>→</button></div></div></section>;
}

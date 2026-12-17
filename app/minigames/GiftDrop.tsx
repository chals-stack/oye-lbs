'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {useI18n} from '../i18n/provider';
import {play} from '../audio';
import {recordStars} from './round';
import {armCountdown, type ShellPhase} from './countdown';

type Drop={id:number;x:number;y:number;speed:number;kind:'gift'|'star'|'coal';spin:number};
type Game={phase:'ready'|'playing'|'paused'|'over';basket:number;drops:Drop[];score:number;time:number;spawn:number;rewarded:boolean;nextId:number};
const BASKET_WIDTH=.18;

export default function GiftDrop({onBack,onReward,onResult}:{onBack:()=>void;onReward:(score:number)=>void;onResult:(score:number)=>void}){
 const {t}=useI18n();
 const canvas=useRef<HTMLCanvasElement>(null),game=useRef<Game>({phase:'ready',basket:.5,drops:[],score:0,time:30,spawn:0,rewarded:false,nextId:1});
 const [phase,setPhase]=useState<Game['phase']>('ready'),[score,setScore]=useState(0),[time,setTime]=useState(30);
 const [shell,setShell]=useState<ShellPhase>('intro'),[count,setCount]=useState(3);
 const cancelCount=useRef<(() => void)|undefined>(undefined);
 const hold=useRef<number|undefined>(undefined);
 const reward=useRef(onReward);
 const result=useRef(onResult);
 useEffect(()=>{reward.current=onReward;result.current=onResult;},[onReward,onResult]);
 const sync=useCallback(()=>{setPhase(game.current.phase);setScore(game.current.score);setTime(Math.max(0,Math.ceil(game.current.time)));},[]);
 const start=useCallback(()=>{game.current={phase:'playing',basket:.5,drops:[],score:0,time:30,spawn:0,rewarded:false,nextId:1};sync();},[sync]);
 const begin=useCallback(()=>{cancelCount.current?.();cancelCount.current=armCountdown(setCount,setShell,()=>start());},[start]);
 const move=useCallback((direction:number)=>{
  if(game.current.phase==='playing')game.current.basket=Math.max(.09,Math.min(.91,game.current.basket+direction*.09));
 },[]);
 const stopHold=useCallback(()=>{window.clearInterval(hold.current);hold.current=undefined;},[]);
 const startHold=useCallback((direction:number)=>{stopHold();move(direction);hold.current=window.setInterval(()=>move(direction),75);},[move,stopHold]);
 useEffect(()=>()=>{stopHold();cancelCount.current?.();},[stopHold]);
 const togglePause=useCallback(()=>{
  if(game.current.phase==='playing')game.current.phase='paused';
  else if(game.current.phase==='paused')game.current.phase='playing';
  sync();
 },[sync]);
 useEffect(()=>{
  function key(e:KeyboardEvent){
   if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey)return;
   if(['arrowleft','q','a'].includes(e.key.toLowerCase())){e.preventDefault();move(-1);}
   if(['arrowright','d'].includes(e.key.toLowerCase())){e.preventDefault();move(1);}
   if(e.code==='Space'&&!e.repeat&&e.target instanceof HTMLElement&&e.target.tagName!=='BUTTON'){e.preventDefault();togglePause();}
  }
  function pauseOnBackground(){if(document.hidden&&game.current.phase==='playing'){game.current.phase='paused';sync();}}
  window.addEventListener('keydown',key);document.addEventListener('visibilitychange',pauseOnBackground);
  return()=>{window.removeEventListener('keydown',key);document.removeEventListener('visibilitychange',pauseOnBackground);};
 },[move,togglePause,sync]);
 useEffect(()=>{const c=canvas.current!,ctx=c.getContext('2d')!;let frame=0,last=performance.now(),lastUi=0;const observer=new ResizeObserver(()=>{const box=c.getBoundingClientRect(),dpr=Math.min(devicePixelRatio,2);c.width=box.width*dpr;c.height=box.height*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);});observer.observe(c);
  function update(dt:number){
   const g=game.current;
   if(g.phase!=='playing')return;
   g.time-=dt;
   g.spawn-=dt;
   if(g.spawn<=0){
    const first=g.nextId<=3, roll=Math.random();
    const kind=first||roll<.68?'gift':roll<.88?'star':'coal';
    const x=first?[.5,.36,.64][g.nextId-1]:.09+Math.random()*.82;
    const rush=1+(30-g.time)/18;
    g.drops.push({id:g.nextId++,x,y:-.05,speed:(.24+Math.random()*.1)*rush,kind,spin:Math.random()*6});
    g.spawn=first?.48:Math.max(.22,.42- (30-g.time)*.006);
   }
   for(const drop of g.drops){
    const previousY=drop.y;
    drop.y+=drop.speed*dt;
    drop.spin+=dt*2;
    if(previousY>=.87||drop.y<.87||Math.abs(drop.x-g.basket)>BASKET_WIDTH/2)continue;
    drop.y=2;
    const delta=drop.kind==='gift'?1:drop.kind==='star'?3:-2;
    g.score=Math.max(0,g.score+delta);
    play(delta>0?'gift':'hit');
   }
   g.drops=g.drops.filter(drop=>drop.y<1.1);
   if(g.time<=0){
    g.phase='over';
    result.current(g.score);
    if(g.score>=12&&!g.rewarded){g.rewarded=true;play('win');reward.current(g.score);}
    sync();
   }
  }
  function drawObject(drop:Drop,x:number,y:number,size:number){
   ctx.save();ctx.translate(x,y);ctx.rotate(drop.spin*.15);
   if(drop.kind==='gift'){
    const side=size*.9;ctx.shadowColor='#0b1e2a88';ctx.shadowBlur=12;ctx.shadowOffsetY=6;
    ctx.fillStyle='#c94549';ctx.fillRect(-side/2,-side/2,side,side);ctx.shadowColor='transparent';
    ctx.fillStyle='#f4d285';ctx.fillRect(-side*.1,-side/2,side*.2,side);ctx.fillRect(-side/2,-side*.1,side,side*.2);
    ctx.strokeStyle='#ffe9af';ctx.lineWidth=2;ctx.strokeRect(-side/2,-side/2,side,side);
    ctx.beginPath();ctx.ellipse(-side*.12,-side*.58,side*.17,side*.1,-.5,0,Math.PI*2);ctx.ellipse(side*.12,-side*.58,side*.17,side*.1,.5,0,Math.PI*2);ctx.stroke();
   }else if(drop.kind==='star'){
    ctx.shadowColor='#ffdc79aa';ctx.shadowBlur=18;ctx.fillStyle='#f5c65e';ctx.beginPath();
    for(let i=0;i<10;i++){const angle=-Math.PI/2+i*Math.PI/5,r=i%2?size*.2:size*.46;const px=Math.cos(angle)*r,py=Math.sin(angle)*r;if(i)ctx.lineTo(px,py);else ctx.moveTo(px,py);}ctx.closePath();ctx.fill();ctx.shadowColor='transparent';ctx.strokeStyle='#fff2bb';ctx.lineWidth=2;ctx.stroke();
   }else{ctx.fillStyle='#252f32';ctx.beginPath();ctx.ellipse(0,0,size*.38,size*.3,.2,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#526267';ctx.lineWidth=2;ctx.stroke();}
   ctx.restore();
  }
  function draw(){const box=c.getBoundingClientRect(),w=box.width,h=box.height,g=game.current;const bg=ctx.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#173d59');bg.addColorStop(1,'#1a6b69');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);ctx.fillStyle='#ffffff22';for(let i=0;i<38;i++){const x=(i*79%w),y=((i*137+performance.now()*.025*(i%3+1))%(h+20))-10;ctx.beginPath();ctx.arc(x,y,2+(i%3),0,Math.PI*2);ctx.fill();}
   ctx.fillStyle='#13302f';ctx.beginPath();ctx.moveTo(0,h*.83);for(let x=0;x<=w;x+=w/7)ctx.lineTo(x,h*(.72+(x/w%2)*.08));ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.fill();
   for(const d of g.drops)drawObject(d,d.x*w,d.y*h,Math.max(22,w*.035));
   const bx=g.basket*w,by=h*.87,bw=w*BASKET_WIDTH,bh=42;ctx.fillStyle='rgba(0,0,0,.25)';ctx.fillRect(bx-bw/2+5,by+8,bw,bh);ctx.fillStyle='#c94e40';ctx.beginPath();ctx.moveTo(bx-bw/2,by);ctx.lineTo(bx+bw/2,by);ctx.lineTo(bx+bw*.38,by+bh);ctx.lineTo(bx-bw*.38,by+bh);ctx.closePath();ctx.fill();ctx.strokeStyle='#f1c76d';ctx.lineWidth=5;ctx.stroke();ctx.fillStyle='#fff';ctx.font='800 14px sans-serif';ctx.textAlign='center';ctx.fillText('LBS',bx,by+27);
  }
  function loop(now:number){let remaining=Math.min(.12,Math.max(0,(now-last)/1000));last=now;while(remaining>0){const dt=Math.min(.025,remaining);update(dt);remaining-=dt;}draw();if(now-lastUi>100){lastUi=now;sync();}frame=requestAnimationFrame(loop);}frame=requestAnimationFrame(loop);return()=>{cancelAnimationFrame(frame);observer.disconnect();};},[sync]);
 function point(event:React.PointerEvent<HTMLCanvasElement>){
  if(game.current.phase!=='playing')return;
  const {left,width}=event.currentTarget.getBoundingClientRect();
  game.current.basket=Math.max(.09,Math.min(.91,(event.clientX-left)/width));
 }
 return <section className="mini-game drop-game">
  <header className="mini-game-header"><button className="mini-back" onClick={onBack}>{t.arcade.back}</button><div><p className="eyebrow">{t.drop.eyebrow}</p><h2>{t.games.drop.title}</h2></div><button className="mini-restart" onClick={begin}>{t.arcade.replay}</button></header>
  <div className="drop-stage">
   <canvas ref={canvas} aria-label={t.drop.canvas} onPointerDown={point} onPointerMove={event=>{if(event.pointerType==='mouse'||event.buttons)point(event);}}/>
   <div className="drop-hud"><span>{t.drop.time} <strong>{time}s</strong></span><span>{t.drop.score} <strong>{score}/12</strong></span></div>
   <div className="drop-controls"><button aria-label={t.drop.left} onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);startHold(-1);}} onPointerUp={stopHold} onPointerCancel={stopHold} onLostPointerCapture={stopHold} onClick={event=>{if(event.detail===0)move(-1);}}>←</button><button aria-label={phase==='paused'?t.drop.resumeRun:t.drop.pause} onClick={togglePause}>{phase==='paused'?'▶':'Ⅱ'}</button><button aria-label={t.drop.right} onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);startHold(1);}} onPointerUp={stopHold} onPointerCancel={stopHold} onLostPointerCapture={stopHold} onClick={event=>{if(event.detail===0)move(1);}}>→</button></div>
   {phase==='paused'&&<div className="ride-overlay"><h3>{t.drop.pause}</h3><button onClick={togglePause}>{t.drop.resume}</button></div>}
   {shell==='intro'&&<div className="ride-overlay"><p className="eyebrow">{t.round.rules}</p><h3>{t.drop.save}</h3><p>{t.drop.help}</p><button onClick={begin}>{t.round.play}</button></div>}
   {shell==='count'&&<div className="ride-overlay"><p className="round-count" role="status" aria-label={t.round.countdown}>{count}</p></div>}
   {phase==='over'&&<div className="ride-overlay" role="region" aria-label={t.round.results}>
    <p className="star-row" aria-label={t.round.stars(recordStars('drop',score))}><b>{'★'.repeat(recordStars('drop',score))}</b><span>{'☆'.repeat(3-recordStars('drop',score))}</span></p>
    <span className="mini-kicker">{t.drop.over}</span>
    <h3>{t.drop.points(score)}</h3>
    <p>{score>=12?t.drop.won:t.drop.leftToWin(12-score)}</p>
    <button onClick={begin}>{t.round.again}</button>
   </div>}
  </div>
 </section>;
}

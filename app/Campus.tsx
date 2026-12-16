'use client';
import Link from 'next/link';
import Image from 'next/image';
import {useEffect,useRef,useState} from 'react';
import {createGame,type Preferences,type GameInput,type GameState} from './game';
import {MISSION_STEPS,ZONE_ORDER,type MissionId,type ZoneId} from './lbs-layout';
import Arcade, {type Game} from './minigames/Arcade';
import {useArcadeProgress} from './arcade-progress';
import styles from './Campus.module.css';
import {BOTTOMS,DEFAULT_APPEARANCE,HAIR_COLORS,HAIR_STYLES,HATS,SKIN_TONES,type Emote} from './character';
import {useI18n,LanguageSwitcher} from './i18n/provider';
import {ACCESSORIES,COATS,useWardrobe} from './wardrobe';
import {play,setMusicVolume,setMuted,unlockAudio} from './audio';
import {drawMinimap} from './terrain';
import OnlinePanel from './online/Panel';
import {reportPose,reportScore} from './online/bridge';

const activities = {
 facade:{game:'ride' as const,icon:'🏍'},
 library:{game:'memory' as const,icon:'✦'},
 preau:{game:'drop' as const,icon:'🎁'},
 hall:{game:'match' as const,icon:'❄'},
};
const defaults:Preferences={mode:'keys',running:false,color:DEFAULT_APPEARANCE.coat,skin:DEFAULT_APPEARANCE.skin,hair:DEFAULT_APPEARANCE.hair,hairColor:DEFAULT_APPEARANCE.hairColor,bottom:DEFAULT_APPEARANCE.bottom,hat:DEFAULT_APPEARANCE.hat,accessory:'none',reduced:false,zoom:22,muted:false,volume:0.7};
const missionKey='oye.mission.v1';
const giftsKey='oye.campus-gifts.v1';
const orientationKey='oye.campus-orientation.v1';
const emptyState:GameState={zone:'facade',stepIndex:0,totalSteps:MISSION_STEPS.length,stepId:'briefing',canInteract:false,completed:false,unlocked:['facade'],guiding:false,dashReady:true,gifts:0,giftHere:true};

export default function Campus(){
 const {t}=useI18n();
 const mount=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDialogElement>(null),settingsButton=useRef<HTMLButtonElement>(null);
 const planDialog=useRef<HTMLDialogElement>(null),planButton=useRef<HTMLButtonElement>(null);
 const engine=useRef<ReturnType<typeof createGame>|null>(null);
 const input=useRef<GameInput>({keys:new Set(),preferences:defaults,paused:false,emote:null});
 const [preferences,setPreferences]=useState(defaults),[gameState,setGameState]=useState<GameState>(emptyState),[ready,setReady]=useState(false),[error,setError]=useState(false),[settings,setSettings]=useState(false),[overview,setOverview]=useState(false),[arcade,setArcade]=useState(false);
 const {tickets,stamps,rewardTickets,spendTickets,bestScores,recordScore}=useArcadeProgress();
 const {own,unlocked}=useWardrobe();
 const [selectedGame,setSelectedGame]=useState<Game>('hub');
 const [planOpen,setPlanOpen]=useState(false);
 const [sheetOpen,setSheetOpen]=useState(false);
 const [orientationHint,setOrientationHint]=useState(false);
 const [missionExpanded,setMissionExpanded]=useState(false);
 const [celebrationDismissed,setCelebrationDismissed]=useState(false);
 const arcadeRegion=useRef<HTMLDivElement>(null);
 const arcadeTrigger=useRef<HTMLElement|null>(null);
 const emoteTimer=useRef(0);
 const lomeAccel=useRef(false);
 const [lomeClock,setLomeClock]=useState('--:--');
 const [lomeRush,setLomeRush]=useState(false);
 useEffect(()=>{
  let prefs={...defaults,reduced:window.matchMedia('(prefers-reduced-motion: reduce)').matches};
  if(window.matchMedia('(pointer: coarse)').matches)prefs.mode='pointer';
  try{const saved=JSON.parse(localStorage.getItem('oye.preferences')??'null');if(saved){prefs={
   mode:saved.mode==='pointer'?'pointer':'keys',running:saved.running===true,
   color:COATS.some(c=>c.value===saved.color)?saved.color:defaults.color,
   skin:SKIN_TONES.some(c=>c.value===saved.skin)?saved.skin:defaults.skin,
   hair:HAIR_STYLES.some(c=>c.value===saved.hair)?saved.hair:defaults.hair,
   hairColor:HAIR_COLORS.some(c=>c.value===saved.hairColor)?saved.hairColor:defaults.hairColor,
   bottom:BOTTOMS.some(c=>c.value===saved.bottom)?saved.bottom:defaults.bottom,
   hat:HATS.some(c=>c.value===saved.hat)?saved.hat:defaults.hat,
   accessory:ACCESSORIES.some(c=>c.id===saved.accessory)?saved.accessory:'none',
   reduced:typeof saved.reduced==='boolean'?saved.reduced:prefs.reduced,
   zoom:typeof saved.zoom==='number'&&Number.isFinite(saved.zoom)?Math.max(14,Math.min(24,saved.zoom)):22,
   muted:saved.muted===true,
   volume:typeof saved.volume==='number'&&Number.isFinite(saved.volume)?Math.max(0,Math.min(1,saved.volume)):defaults.volume,
  };}}catch{/* Storage is optional. */}
  let initialStep=0;
  let collected:ZoneId[]=[];
  try{const saved=JSON.parse(localStorage.getItem(giftsKey)??'[]');if(Array.isArray(saved))collected=ZONE_ORDER.filter(id=>saved.includes(id));}catch{/* Storage is optional. */}
  try{
   const saved=Number(localStorage.getItem(missionKey));
   if(Number.isInteger(saved)&&saved>=0&&saved<=MISSION_STEPS.length)initialStep=saved;
  }catch{/* Storage is optional. */}
  let showHint=initialStep===0;
  try{showHint=initialStep===0&&!localStorage.getItem(orientationKey);}catch{/* Storage is optional. */}
  input.current.preferences=prefs;
  function boot(){
   setPreferences(prefs);
   setOrientationHint(showHint);
   if(initialStep===MISSION_STEPS.length)setCelebrationDismissed(true);
  }
  boot();
  const host=mount.current!;
  function loseContext(){
   input.current.covered=true;
   input.current.paused=true;
   engine.current?.stop();
   setReady(false);
   setError(true);
  }
  host.addEventListener('webglcontextlost',loseContext,true);
  try{
   engine.current=createGame(host,input.current,setGameState,{initialStep,collected,onGift(zones){try{localStorage.setItem(giftsKey,JSON.stringify(zones));}catch{/* Storage is optional. */}},onProgress(step){
    try{localStorage.setItem(missionKey,String(step));}catch{/* Storage is optional. */}
   },onCue(cue){play(cue==='interact'?'tap':cue);},onPose(pose){reportPose(pose);if(mapRef.current)drawMinimap(mapRef.current,pose.x,pose.z);}});
   function markReady(){setReady(true);}
   markReady();
  }catch{
   host.replaceChildren();
   loseContext();
  }
  const unlock=()=>{setMusicVolume(input.current.preferences.volume);unlockAudio(!input.current.preferences.muted);};
  window.addEventListener('pointerdown',unlock,{once:true});
  return()=>{
   window.removeEventListener('pointerdown',unlock);
   window.clearTimeout(emoteTimer.current);
   host.removeEventListener('webglcontextlost',loseContext,true);
   engine.current?.dispose();
   engine.current=null;
  };
 },[]);
 useEffect(()=>{setMuted(preferences.muted);setMusicVolume(preferences.volume);},[preferences.muted,preferences.volume]);
 useEffect(()=>{
  const tick=()=>{
    const fixed=new URLSearchParams(window.location.search).get('lome');
    let minutes:number;
    if(fixed&&/^\d{1,2}:\d{2}$/.test(fixed)){
      const [hour,minute]=fixed.split(':').map(Number);
      minutes=hour*60+minute;
    }else{
      const now=new Date();
      minutes=now.getUTCHours()*60+now.getUTCMinutes();
      if(lomeAccel.current)minutes=(minutes+Math.floor(performance.now()/800)*5)%(24*60);
    }
    input.current.lomeMinutes=minutes;
    setLomeClock(`${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`);
    setLomeRush(minutes>=17*60&&minutes<18*60);
  };
  tick();
  const id=window.setInterval(tick,400);
  return()=>window.clearInterval(id);
 },[]);
 useEffect(()=>{
  if(arcade)arcadeRegion.current?.focus();
  else if(arcadeTrigger.current){
   arcadeTrigger.current.focus();
   arcadeTrigger.current=null;
  }
 },[arcade]);
 useEffect(()=>{
  if(!arcade)return;
  function onKey(event:KeyboardEvent){
   if(event.key!=='Escape')return;
   event.preventDefault();
   input.current.paused=error;input.current.covered=error;setArcade(false);
  }
  window.addEventListener('keydown',onKey);
  return()=>window.removeEventListener('keydown',onKey);
 },[arcade,error]);
 const mapRef=useRef<HTMLCanvasElement>(null);
 function update(patch:Partial<Preferences>){const next={...input.current.preferences,...patch};engine.current?.stop();input.current.preferences=next;setPreferences(next);try{localStorage.setItem('oye.preferences',JSON.stringify(next));}catch{/* Optional storage. */}
  try{
   const id=localStorage.getItem('oye.player-id');
   if(!id)return;
   const name=localStorage.getItem('oye.online-name')||'Awa';
   void fetch('/api/profile',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,name,appearance:{color:next.color,skin:next.skin,hair:next.hair,accessory:next.accessory,hairColor:next.hairColor,bottom:next.bottom,hat:next.hat}})});
  }catch{/* The campus keeps the local avatar when the profile route is absent. */}
 }
 function openSettings(){setSheetOpen(false);engine.current?.stop();input.current.paused=true;setSettings(true);dialog.current?.showModal();}
 function closeSettings(){dialog.current?.close();input.current.paused=false;setSettings(false);settingsButton.current?.focus();}
 const activity=activities[gameState.zone];
 const stepCopy=gameState.stepId?t.mission.steps[gameState.stepId]:null;
 const objective=MISSION_STEPS[gameState.stepIndex] as typeof MISSION_STEPS[number]|undefined;
 function launch(game:Game){
  setSheetOpen(false);
  arcadeTrigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  engine.current?.stop();
  input.current.paused=true;
  input.current.covered=true;
  setSelectedGame(game);
  setArcade(true);
 }
 function closeArcade(){input.current.paused=error;input.current.covered=error;setArcade(false);}
 const directions=[['',''],['↑','arrowup'],['',''],['←','arrowleft'],['↓','arrowdown'],['→','arrowright']] as const;
 function visit(zone:ZoneId){setSheetOpen(false);input.current.overview=false;setOverview(false);engine.current?.goToZone(zone);}
 function dismissOrientation(){
  setOrientationHint(false);
  try{localStorage.setItem(orientationKey,'1');}catch{/* Storage is optional. */}
 }
 function guide(){
  setSheetOpen(false);
  if(gameState.guiding){engine.current?.stop();return;}
  dismissOrientation();
  setOverview(false);
  setMissionExpanded(false);
  engine.current?.goToObjective();
 }
 function openPlan(){
  setSheetOpen(false);
  if(!planDialog.current||planDialog.current.open)return;
  dismissOrientation();
  engine.current?.stop();
  input.current.paused=true;
  planDialog.current.showModal();
  setPlanOpen(true);
 }
 function closePlan(){
  planDialog.current?.close();
  input.current.paused=false;
  setPlanOpen(false);
  planButton.current?.focus();
 }
 function previewZone(){
  closePlan();
  input.current.overview=!overview;
  setOverview(!overview);
 }
 function triggerEmote(kind:Exclude<Emote,null>){
  input.current.emote=kind;
  window.clearTimeout(emoteTimer.current);
  emoteTimer.current=window.setTimeout(()=>{input.current.emote=null;},1600);
 }
 function reward(amount:number, game:Game, score:number){rewardTickets(amount,game,score);reportScore(game,score);}
 function selectCoat(coat:typeof COATS[number]){
  if(!unlocked(coat.id,coat.cost)){
   if(tickets<coat.cost||!spendTickets(coat.cost))return;
   own(coat.id);
   play('buy');
  }
  update({color:coat.value});
 }
 function selectAccessory(item:typeof ACCESSORIES[number]){
  if(!unlocked(item.id,item.cost)){
   if(tickets<item.cost||!spendTickets(item.cost))return;
   own(item.id);
   play('buy');
  }
  update({accessory:item.id});
 }
 function roomCard(id:ZoneId){
  const zone=t.zones[id];
  const current=gameState.zone===id,isObjective=objective?.zone===id&&!gameState.completed;
  return <button key={id} className={styles.planRoom} data-current={current} data-room={id}
   aria-label={t.campus.visit(zone.name)} aria-current={current?'location':undefined}
   onClick={()=>{closePlan();if(!current)visit(id);}}>
   <span className={styles.roomIcon} aria-hidden="true">{id==='facade'?'⌂':id==='library'?'▤':id==='preau'?'✦':'▥'}</span>
   <strong>{zone.name}</strong>
   <small>{zone.subtitle}</small>
   <span className={styles.roomState}>{current?t.campus.youAreHere:isObjective?t.campus.missionTarget:t.campus.visitHint}</span>
  </button>;
 }
 const hairName=t.avatar.hair[preferences.hair];
 const skinName=t.avatar.skin[SKIN_TONES.find(tone=>tone.value===preferences.skin)?.id ?? 'mahogany'];
 return <main className={`game relative ${styles.campus} ${error?styles.fallbackCampus:''}`}>
  <div ref={mount} hidden={error} className="absolute inset-0" aria-label={t.campus.scene}/>
  <div inert={arcade} aria-hidden={arcade || undefined}>
  {error ? <section className={styles.fallback}>
   <p className="eyebrow">{t.campus.fallbackEyebrow}</p>
   <h1>{t.campus.fallbackTitle}</h1>
   <p>{t.campus.fallbackBody}</p>
   <div className={styles.fallbackLinks}>
    <Link href="/jeux">{t.campus.allGames}</Link>
    <Link href="/esport">{t.campus.arena}</Link>
   </div>
   <div className={styles.fallbackGames} aria-label={t.campus.gameList}>
    {ZONE_ORDER.map(id=>{const item=activities[id];const game=t.games[item.game];return <button key={item.game} onClick={()=>launch(item.game)}>
     <span aria-hidden="true">{item.icon}</span>{game.title}
    </button>;})}
   </div>
   <button className={styles.retry} onClick={()=>window.location.reload()}>{t.campus.retry3d}</button>
  </section> : <>
  <div className={styles.chrome}>
   <div className={`panel ${styles.brandMini}`} data-hud-item><Image className="brand-mark" src="/brand/oye-logo.png" alt="" width={36} height={36}/></div>
   <button type="button" className={`panel ${styles.timeChip}`} data-hud-item data-rush={lomeRush||undefined} onClick={()=>setSheetOpen(true)} aria-label={t.campus.lomeTime(lomeClock)}><span>{lomeClock}</span>{lomeRush&&<i className={styles.rushDot} aria-hidden="true"/>}</button>
   <button type="button" className={`panel ${styles.menuButton}`} data-hud-item aria-label={t.campus.menu} aria-expanded={sheetOpen} aria-controls="hud-sheet" onClick={()=>setSheetOpen(open=>!open)}>{sheetOpen?'×':'☰'}</button>
   <button type="button" className={`panel ${styles.objectiveChip}`} data-hud="chip" data-hud-item onClick={()=>setSheetOpen(true)}><strong>{gameState.completed?t.mission.doneTitle:stepCopy?.title}</strong><span>{t.campus.gifts(gameState.gifts)}</span></button>
  </div>
  <div id="hud-sheet" className={styles.sheet} data-open={sheetOpen?'true':'false'}>
  <button type="button" className={styles.closeSheet} onClick={()=>setSheetOpen(false)}>{t.campus.closeMenu}</button>
  <header className="game-header"><div className="panel brand"><Image className="brand-mark" src="/brand/oye-logo.png" alt="" width={40} height={40}/><span className="text-4xl font-black tracking-tighter">oye<span className="text-red-400">.</span></span><span className="brand-subtitle">{t.campus.brand}</span></div><div className="header-actions"><LanguageSwitcher/><OnlinePanel appearance={preferences} onPeers={peers=>engine.current?.setPeers(peers)}/><button className="panel settings-button" aria-pressed={preferences.muted} aria-label={preferences.muted?t.sound.unmute:t.sound.mute} onClick={()=>update({muted:!preferences.muted})}>{preferences.muted?'🔇':'🔊'}</button><Link href="/esport" className="panel arcade-button arena-entry">{t.campus.esport}</Link><button aria-label={t.campus.gamesAria(tickets)} onClick={()=>launch('hub')} className="panel arcade-button">▦ <span>{t.campus.games}</span><small>{tickets}</small></button><button aria-label={t.campus.settings} ref={settingsButton} onClick={openSettings} className="panel settings-button" aria-haspopup="dialog" aria-expanded={settings}>⚙ <span>{t.campus.settings}</span></button></div></header>
  <section className="panel mission">
   <p className="eyebrow">{gameState.completed?t.mission.doneEyebrow:t.mission.stepEyebrow(gameState.stepIndex+1,gameState.totalSteps)}</p>
   <h1>{gameState.completed?t.mission.doneTitle:stepCopy?.title}</h1>
   <p className={styles.giftLine} data-gifts>{t.campus.gifts(gameState.gifts)}</p>
   <button className={styles.missionToggle} aria-expanded={missionExpanded} aria-controls="campus-mission-details" onClick={()=>setMissionExpanded(!missionExpanded)}>{missionExpanded?t.mission.hideDetails:t.mission.showDetails}</button>
   <div id="campus-mission-details" className={missionExpanded?styles.missionExpanded:styles.missionDetails}>
    {!gameState.completed&&stepCopy&&<p className="mission-description">{stepCopy.instruction}</p>}
    <div className="mission-zone"><span>{t.zones[gameState.zone].kicker}</span><strong>{t.zones[gameState.zone].name}</strong></div>
    <div className="mission-count"><span>{t.mission.preparing}</span><span>{Math.round(gameState.stepIndex/gameState.totalSteps*100)}%</span></div>
    <div className="progress-track"><div style={{width:gameState.stepIndex/gameState.totalSteps*100+'%'}}/></div>
    <p className={styles.giftHint}>{gameState.gifts===4?t.campus.giftsAll:gameState.giftHere?t.campus.giftsHere:t.campus.giftsElsewhere}</p>
   </div>
   {orientationHint&&ready&&!settings&&<aside className={styles.orientationHint} aria-label={t.campus.hintAria}>
    <p>{t.campus.hint}</p>
    <button aria-label={t.campus.dismissHint} onClick={dismissOrientation}>×</button>
   </aside>}
   {gameState.completed
    ? <button className="mission-route" onClick={()=>{setCelebrationDismissed(false);engine.current?.reset();}}>{t.mission.restart}</button>
    : <button className="mission-route" onClick={guide}>{gameState.guiding?t.mission.cancelGuide:t.mission.guide}</button>}
  </section>
  <nav className="panel zone-nav" aria-label={t.campus.zonesAria}><div className="floor-label"><span>{t.floors.ground}</span><strong>{t.floors.groundName}</strong></div>{ZONE_ORDER.slice(0,3).map((id,index)=><button key={id} aria-label={t.zones[id].name} aria-current={gameState.zone===id?'page':undefined} onClick={()=>visit(id)}><span>{index+1}</span>{t.zones[id].name}</button>)}<div className="floor-label upper"><span>{t.floors.upper}</span><strong>{t.floors.upperName}</strong></div><button aria-label={t.zones.hall.name} aria-current={gameState.zone==='hall'?'page':undefined} onClick={()=>visit('hall')}><span>↑</span>{t.zones.hall.name}</button>  </nav>
  <canvas ref={mapRef} className="campus-minimap" width={148} height={104} aria-label={t.campus.minimap}/>
  <div className="panel player-card"><span className="avatar-dot" style={{background:preferences.color,color:preferences.skin}}>●</span><div><strong>{t.campus.avatarTitle}</strong><small>{t.campus.avatarMeta(hairName,preferences.mode==='pointer')}</small></div></div>
  <div className={styles.emotes}>{(['wave','dance'] as const).map(kind=><button key={kind} className="panel" onClick={()=>triggerEmote(kind)}>{kind==='wave'?'👋': '💃'} <span>{kind==='wave'?t.campus.wave:t.campus.dance}</span></button>)}</div>
  <footer className="panel game-help">{!ready?t.campus.loading:gameState.guiding?t.campus.helpGuide:preferences.mode==='pointer'?t.campus.helpPointer:t.campus.helpKeys}</footer>
  <div className="panel lome-clock" aria-live="polite"><span>{t.campus.lomeTime(lomeClock)}</span>{lomeRush&&<strong>{t.campus.rush}</strong>}<button type="button" onClick={()=>{lomeAccel.current=!lomeAccel.current;}}>{t.campus.accelerate}</button></div>
  {!settings&&ready&&<button className="panel campus-activity" onClick={()=>launch(activity.game)}><span aria-hidden="true">{activity.icon}</span><span><small>{stamps.includes(activity.game)?t.campus.stamp:t.campus.placeChallenge}</small><strong>{t.games[activity.game].title}</strong></span><span aria-hidden="true">→</span></button>}
  </div>
  <div className="panel camera-controls" data-hud-item aria-label={t.campus.camera}><button aria-label={t.campus.cameraLeft} onClick={()=>engine.current?.rotateCamera(-1)}>↶</button><span>{t.campus.camera}</span><button aria-label={t.campus.cameraRight} onClick={()=>engine.current?.rotateCamera(1)}>↷</button></div>
  <button ref={planButton} className="panel overview-button" data-hud-item aria-haspopup="dialog" aria-expanded={planOpen} onClick={openPlan}><span className={styles.planMark} aria-hidden="true">◇</span><span className={styles.planLabel}>{t.campus.plan}</span></button>
  {overview&&<button className={`panel ${styles.exitOverview}`} onClick={()=>{input.current.overview=false;setOverview(false);}}>{t.campus.backToCharacter}</button>}
  <p className="osm-credit" data-hud-item>{t.campus.mapCredit}</p>
  {!settings&&!overview&&gameState.canInteract&&!gameState.completed&&stepCopy&&<button className="action-button" onClick={()=>engine.current?.interact()}><span>E</span><strong>{stepCopy.action}</strong></button>}
  {!settings&&preferences.mode==='keys'&&<div className="direction-pad" aria-label={t.campus.touchPad}>{directions.map(([label,key],i)=>key?<button key={key} aria-label={key==='arrowup'?t.campus.forward:key==='arrowdown'?t.campus.back:key==='arrowleft'?t.campus.left:t.campus.right} className="panel direction" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);input.current.keys.add(key)}} onPointerUp={()=>input.current.keys.delete(key)} onPointerCancel={()=>input.current.keys.delete(key)} onLostPointerCapture={()=>input.current.keys.delete(key)}>{label}</button>:<span key={i}/>)}</div>}
  {!settings&&preferences.mode==='pointer'&&<div className="panel pointer-label">◎ <span>{t.campus.pointerHint}</span></div>}
  {!settings&&!overview&&ready&&<button className={styles.dashButton} data-hud-item disabled={!gameState.dashReady} onClick={()=>engine.current?.dash()} aria-label={gameState.dashReady?t.campus.dash:t.campus.dashCooling}>⚡ <span>{gameState.dashReady?t.campus.dashLabel:t.campus.dashWait}</span></button>}
  <dialog ref={planDialog} className={styles.planDialog} aria-labelledby="plan-title" onCancel={event=>{event.preventDefault();closePlan();}}>
   <header className={styles.planHeader}>
    <div><p className="eyebrow">{t.campus.fallbackEyebrow}</p><h2 id="plan-title">{t.campus.planTitle}</h2></div>
    <button className="close-button" aria-label={t.campus.closePlan} onClick={closePlan}>×</button>
   </header>
   <div className={styles.planFloor}>
    <h3>{t.campus.groundFloor}</h3>
    <div className={styles.planRooms}>{ZONE_ORDER.slice(0,3).map(roomCard)}</div>
   </div>
   <div className={styles.planFloor}>
    <h3>{t.campus.upperFloor}</h3>
    <div className={styles.planRooms}>{roomCard('hall')}</div>
   </div>
   {objective&&!gameState.completed&&<div className={styles.planObjective}>
    <div><small>{t.campus.objective(t.zones[objective.zone].name)}</small><strong>{t.mission.steps[objective.id as MissionId].title}</strong></div>
    <button onClick={()=>{closePlan();guide();}}>{t.campus.joinObjective}</button>
   </div>}
   <button className={styles.planPreview} onClick={previewZone}>{overview?t.campus.leaveOverview:t.campus.showOverview}</button>
  </dialog>
  <dialog ref={dialog} className="settings-dialog" onCancel={e=>{e.preventDefault();closeSettings();}} aria-labelledby="settings-title">
   <div className="dialog-heading"><div><p className="eyebrow">{t.campus.settingsEyebrow}</p><h2 id="settings-title">{t.campus.settingsTitle}</h2></div><button onClick={closeSettings} className="close-button" aria-label={t.campus.closeSettings}>×</button></div>
   <LanguageSwitcher/>
   <fieldset><legend>{t.campus.moveLegend}</legend><div className="control-options">{([{value:'keys' as const,icon:'↗',name:t.campus.keysName,description:t.campus.keysDescription},{value:'pointer' as const,icon:'◎',name:t.campus.pointerName,description:t.campus.pointerDescription}]).map(option=><label className={'control-option '+(preferences.mode===option.value?'selected':'')} key={option.value}><input type="radio" name="control-mode" value={option.value} checked={preferences.mode===option.value} onChange={()=>update({mode:option.value})}/><span className="option-icon">{option.icon}</span><strong>{option.name}</strong><small>{option.description}</small></label>)}</div></fieldset>
   <p className="settings-tip">{preferences.mode==='pointer'?t.campus.tipPointer:t.campus.tipKeys}</p>
   <fieldset><legend>{t.campus.avatarTitle}</legend><div className={styles.avatarPreview} aria-label={t.campus.preview(skinName,hairName)}><span className={styles.previewHat} style={{background:preferences.color}}/><span className={styles.previewHair} data-hair={preferences.hair}/><span className={styles.previewFace} style={{background:preferences.skin}}><i/><i/></span><span className={styles.previewCoat} style={{background:preferences.color}}/></div></fieldset>
   <fieldset><legend>{t.campus.skinLegend}</legend><div className="swatches">{SKIN_TONES.map(tone=><button key={tone.value} aria-label={t.avatar.skin[tone.id]} aria-pressed={preferences.skin===tone.value} onClick={()=>update({skin:tone.value})} style={{background:tone.value}}>{preferences.skin===tone.value?'✓':''}</button>)}</div></fieldset>
   <fieldset><legend>{t.campus.hairLegend}</legend><div className={styles.hairOptions}>{HAIR_STYLES.map(hair=><button key={hair.value} aria-pressed={preferences.hair===hair.value} onClick={()=>update({hair:hair.value})}>{t.avatar.hair[hair.id]}</button>)}</div></fieldset>
   <fieldset><legend>{t.campus.hairColorLegend}</legend><div className="swatches">{HAIR_COLORS.map(color=><button key={color.id} aria-label={t.avatar.hairColor[color.id]} aria-pressed={preferences.hairColor===color.value} onClick={()=>update({hairColor:color.value})} style={{background:color.value}}>{preferences.hairColor===color.value?'✓':''}</button>)}</div></fieldset>
   <fieldset><legend>{t.campus.hatLegend}</legend><div className={styles.hairOptions}>{HATS.map(hat=><button key={hat.value} aria-pressed={preferences.hat===hat.value} onClick={()=>update({hat:hat.value})}>{t.avatar.hat[hat.id]}</button>)}</div></fieldset>
   <fieldset><legend>{t.campus.coatLegend}</legend><div className="swatches">{COATS.map(coat=>{const ownedCoat=unlocked(coat.id,coat.cost);const name=t.avatar.coat[coat.id];return <button key={coat.id} aria-label={ownedCoat?name:t.campus.unlock(name,coat.cost)} aria-pressed={preferences.color===coat.value} disabled={!ownedCoat&&tickets<coat.cost} onClick={()=>selectCoat(coat)} style={{background:coat.value}}>{preferences.color===coat.value?'✓':ownedCoat?'':coat.cost}</button>;})}</div></fieldset>
   <fieldset><legend>{t.campus.bottomLegend}</legend><div className="swatches">{BOTTOMS.map(item=><button key={item.id} aria-label={t.avatar.bottom[item.id]} aria-pressed={preferences.bottom===item.value} onClick={()=>update({bottom:item.value})} style={{background:item.value}}>{preferences.bottom===item.value?'✓':''}</button>)}</div></fieldset>
   <fieldset><legend>{t.campus.accessoryLegend}</legend><div className={styles.hairOptions}>{ACCESSORIES.map(item=>{const ownedItem=unlocked(item.id,item.cost);const name=t.avatar.accessory[item.id];return <button key={item.id} aria-label={ownedItem?t.campus.equip(name):t.campus.unlock(name,item.cost)} aria-pressed={preferences.accessory===item.id} disabled={!ownedItem&&tickets<item.cost} onClick={()=>selectAccessory(item)}>{name}{item.cost&&!ownedItem?` · ${item.cost}`:''}</button>;})}</div></fieldset>
   <section className={styles.shop} aria-label={t.campus.shopTitle}>
    <h3>{t.campus.shopTitle}</h3>
    <p>{t.campus.shopHelp}</p>
    <p><strong>{t.campus.shopBalance(tickets)}</strong></p>
   </section>
   <label className="setting-row"><span>{t.campus.runDefault}<small>{t.campus.runHint}</small></span><input type="checkbox" checked={preferences.running} onChange={e=>update({running:e.target.checked})}/></label>
   <label className="setting-row"><span>{t.campus.reduceMotion}<small>{t.campus.reduceHint}</small></span><input type="checkbox" checked={preferences.reduced} onChange={e=>update({reduced:e.target.checked})}/></label>
   <label className="setting-row"><span>{preferences.muted?t.sound.unmute:t.sound.mute}</span><input type="checkbox" checked={preferences.muted} onChange={e=>update({muted:e.target.checked})}/></label>
   <label className="zoom-setting">{t.sound.volume}<input aria-label={t.sound.volume} type="range" min="0" max="1" step="0.05" value={preferences.volume} onChange={e=>update({volume:Number(e.target.value)})}/></label>
   <label className="zoom-setting">{t.campus.zoom}<input aria-label={t.campus.zoom} type="range" min="14" max="24" step="1" value={preferences.zoom} onChange={e=>update({zoom:Number(e.target.value)})}/><span>{t.campus.zoomNear} <span>{t.campus.zoomFar}</span></span></label>
   <button className="primary-button" onClick={closeSettings}>{t.campus.backToCampus}</button><p className="saved-note">{t.campus.saved}</p>
  </dialog>
  {gameState.completed&&!settings&&!celebrationDismissed&&<div className={`completion ${styles.celebration}`}><section className="panel"><p className="text-4xl">✦</p><h2>{t.mission.celebrationTitle}</h2><p>{t.mission.celebrationBody}</p><button className="primary-button" onClick={()=>setCelebrationDismissed(true)}>{t.mission.continue}</button></section></div>}
  </>}
  </div>
  {arcade&&<div ref={arcadeRegion} tabIndex={-1} role="region" aria-label={t.arcade.region} onKeyDown={event=>{if(event.key==='Escape')closeArcade();}}><Arcade tickets={tickets} stamps={stamps} bestScores={bestScores} onReward={reward} onRecord={recordScore} onClose={closeArcade} initialGame={selectedGame}/></div>}
 </main>;
}

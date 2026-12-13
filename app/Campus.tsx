'use client';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {createGame,type Preferences,type GameInput,type GameState} from './game';
import {MISSION_STEPS,ZONE_LAYOUTS,ZONE_ORDER,type ZoneId} from './lbs-layout';
import Arcade, {type Game} from './minigames/Arcade';
import {useArcadeProgress} from './arcade-progress';
import styles from './Campus.module.css';
import {DEFAULT_APPEARANCE,HAIR_STYLES,SKIN_TONES} from './character';
const activities = {
 facade:{game:'ride',title:'Lomé Ride',icon:'🏍'},
 library:{game:'memory',title:'Mémoire des fêtes',icon:'✦'},
 preau:{game:'drop',title:'Pluie de cadeaux',icon:'🎁'},
 hall:{game:'match',title:'Éclats de Noël',icon:'❄'},
} as const;
const rooms = {
 facade: {icon:'⌂', subtitle:'Entrée principale'},
 library: {icon:'▤', subtitle:'Rayons et tables de lecture'},
 preau: {icon:'✦', subtitle:'Espace ouvert et décorations'},
 hall: {icon:'▥', subtitle:'Projection et scène'},
};
const defaults:Preferences={mode:'keys',running:false,color:DEFAULT_APPEARANCE.coat,skin:DEFAULT_APPEARANCE.skin,hair:DEFAULT_APPEARANCE.hair,reduced:false,zoom:22};
const colors=[{value:'#ce4b48',name:'Rouge Noël'},{value:'#3d8074',name:'Vert sapin'},{value:'#537ba4',name:'Bleu glacier'}];
const missionKey='oye.mission.v1';
const giftsKey='oye.campus-gifts.v1';
const orientationKey='oye.campus-orientation.v1';
export default function Campus({onExit}:{onExit?:()=>void}){
 const mount=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDialogElement>(null),settingsButton=useRef<HTMLButtonElement>(null);
 const planDialog=useRef<HTMLDialogElement>(null),planButton=useRef<HTMLButtonElement>(null);
 const engine=useRef<ReturnType<typeof createGame>|null>(null);
 const input=useRef<GameInput>({keys:new Set(),preferences:defaults,paused:false});
 const [preferences,setPreferences]=useState(defaults),[gameState,setGameState]=useState<GameState>({zone:'facade',stepIndex:0,totalSteps:MISSION_STEPS.length,task:'Prendre le briefing',instruction:'Consulte le panneau lumineux près de l’entrée LBS.',action:'Lire le briefing',canInteract:false,completed:false,unlocked:['facade'],guiding:false,dashReady:true,gifts:0,giftHere:true}),[ready,setReady]=useState(false),[error,setError]=useState(false),[settings,setSettings]=useState(false),[overview,setOverview]=useState(false),[arcade,setArcade]=useState(false);
 const {tickets,stamps,rewardTickets,bestScores}=useArcadeProgress();
 const [selectedGame,setSelectedGame]=useState<Game>('hub');
 const [planOpen,setPlanOpen]=useState(false);
 const [orientationHint,setOrientationHint]=useState(false);
 const [missionExpanded,setMissionExpanded]=useState(false);
 const [celebrationDismissed,setCelebrationDismissed]=useState(false);
 const arcadeRegion=useRef<HTMLDivElement>(null);
 const arcadeTrigger=useRef<HTMLElement|null>(null);
 useEffect(()=>{
  let prefs={...defaults,reduced:window.matchMedia('(prefers-reduced-motion: reduce)').matches};
  if(window.matchMedia('(pointer: coarse)').matches)prefs.mode='pointer';
  try{const saved=JSON.parse(localStorage.getItem('oye.preferences')??'null');if(saved){prefs={mode:saved.mode==='pointer'?'pointer':'keys',running:saved.running===true,color:colors.some(c=>c.value===saved.color)?saved.color:defaults.color,skin:SKIN_TONES.some(c=>c.value===saved.skin)?saved.skin:defaults.skin,hair:HAIR_STYLES.some(c=>c.value===saved.hair)?saved.hair:defaults.hair,reduced:typeof saved.reduced==='boolean'?saved.reduced:prefs.reduced,zoom:typeof saved.zoom==='number'&&Number.isFinite(saved.zoom)?Math.max(14,Math.min(24,saved.zoom)):22};}}catch{/* Storage is optional. */}
  let initialStep=0;
  let collected:ZoneId[]=[];
  try{const saved=JSON.parse(localStorage.getItem(giftsKey)??'[]');if(Array.isArray(saved))collected=ZONE_ORDER.filter(id=>saved.includes(id));}catch{/* Storage is optional. */}
  try{
   const saved=Number(localStorage.getItem(missionKey));
   if(Number.isInteger(saved)&&saved>=0&&saved<=MISSION_STEPS.length)initialStep=saved;
  }catch{/* Storage is optional. */}
  try{setOrientationHint(initialStep===0&&!localStorage.getItem(orientationKey));}catch{setOrientationHint(initialStep===0);}
  input.current.preferences=prefs;
  setPreferences(prefs);
  if(initialStep===MISSION_STEPS.length)setCelebrationDismissed(true);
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
   }});
   setReady(true);
  }catch{
   host.replaceChildren();
   loseContext();
  }
  return()=>{
   host.removeEventListener('webglcontextlost',loseContext,true);
   engine.current?.dispose();
   engine.current=null;
  };
 },[]);
 useEffect(()=>{
  if(arcade)arcadeRegion.current?.focus();
  else if(arcadeTrigger.current){
   arcadeTrigger.current.focus();
   arcadeTrigger.current=null;
  }
 },[arcade]);
 function update(patch:Partial<Preferences>){const next={...input.current.preferences,...patch};engine.current?.stop();input.current.preferences=next;setPreferences(next);try{localStorage.setItem('oye.preferences',JSON.stringify(next));}catch{/* Optional storage. */}}
 function openSettings(){engine.current?.stop();input.current.paused=true;setSettings(true);dialog.current?.showModal();}
 function closeSettings(){dialog.current?.close();input.current.paused=false;setSettings(false);settingsButton.current?.focus();}
 const activity=activities[gameState.zone];
 const objective=MISSION_STEPS[gameState.stepIndex];
 function launch(game:Game){
  arcadeTrigger.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  engine.current?.stop();
  input.current.paused=true;
  input.current.covered=true;
  setSelectedGame(game);
  setArcade(true);
 }
 function openArcade(){launch('hub');}
 function closeArcade(){input.current.paused=error;input.current.covered=error;setArcade(false);}
 const directions=[['',''],['↑','arrowup'],['',''],['←','arrowleft'],['↓','arrowdown'],['→','arrowright']];
 function visit(zone:ZoneId){input.current.overview=false;setOverview(false);engine.current?.goToZone(zone);}
 function dismissOrientation(){
  setOrientationHint(false);
  try{localStorage.setItem(orientationKey,'1');}catch{/* Storage is optional. */}
 }
 function guide(){
  if(gameState.guiding){engine.current?.stop();return;}
  dismissOrientation();
  setOverview(false);
  setMissionExpanded(false);
  engine.current?.goToObjective();
 }
 function openPlan(){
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
 function roomCard(id:ZoneId){
  const current=gameState.zone===id,isObjective=objective?.zone===id;
  return <button key={id} className={styles.planRoom} data-current={current} data-room={id}
   aria-label={`Visiter ${ZONE_LAYOUTS[id].name}`} aria-current={current?'location':undefined}
   onClick={()=>{closePlan();if(!current)visit(id);}}>
   <span className={styles.roomIcon} aria-hidden="true">{rooms[id].icon}</span>
   <strong>{ZONE_LAYOUTS[id].name}</strong>
   <small>{rooms[id].subtitle}</small>
   <span className={styles.roomState}>{current?'Tu es ici':isObjective?'Objectif de mission':'Visiter →'}</span>
  </button>;
 }
 return <main className={`game relative ${styles.campus} ${error?styles.fallbackCampus:''}`}>
  <div ref={mount} hidden={error} className="absolute inset-0" aria-label="Campus de Noël en 3D"/>
  <div inert={arcade} aria-hidden={arcade || undefined}>
  {error ? <section className={styles.fallback}>
   <p className="eyebrow">Oye · Lomé Business School</p>
   <h1>Le campus en mode léger</h1>
   <p>La vue 3D est indisponible sur cet appareil. Choisis un mini-jeu ou lance le sprint e-sport.</p>
   <div className={styles.fallbackLinks}>
    <Link href="/jeux">Tous les mini-jeux</Link>
    <Link href="/esport">Oye Arena</Link>
   </div>
   <div className={styles.fallbackGames} aria-label="Jeux du campus">
    {Object.values(activities).map(item=><button key={item.game} onClick={()=>launch(item.game)}>
     <span aria-hidden="true">{item.icon}</span>{item.title}
    </button>)}
   </div>
   <button className={styles.retry} onClick={()=>window.location.reload()}>Réessayer la 3D</button>
  </section> : <>
  <header className="game-header"><div className="panel brand"><span className="text-4xl font-black tracking-tighter">oye<span className="text-red-400">.</span></span><span className="brand-subtitle">LBS · Lomé</span></div><div className="header-actions"><Link href="/esport" className="panel arcade-button arena-entry">E-sport</Link>{onExit&&<button aria-label="Retour au village" onClick={onExit} className="panel arcade-button">← <span>Village</span></button>}<button aria-label={`Mini-jeux, ${tickets} tickets`} onClick={openArcade} className="panel arcade-button">▦ <span>Mini-jeux</span><small>{tickets}</small></button><button aria-label="Paramètres" ref={settingsButton} onClick={openSettings} className="panel settings-button" aria-haspopup="dialog" aria-expanded={settings}>⚙ <span>Paramètres</span></button></div></header>
  <section className="panel mission">
   <p className="eyebrow">{gameState.completed?'Mission terminée':`Mission · étape ${gameState.stepIndex+1} / ${gameState.totalSteps}`}</p>
   <h1>{gameState.completed?'La veillée est prête':gameState.task}</h1>
   <button className={styles.missionToggle} aria-expanded={missionExpanded} aria-controls="campus-mission-details" onClick={()=>setMissionExpanded(!missionExpanded)}>{missionExpanded?'Masquer les détails':'Détails de mission'}</button>
   <div id="campus-mission-details" className={missionExpanded?styles.missionExpanded:styles.missionDetails}>
    {!gameState.completed&&<p className="mission-description">{gameState.instruction}</p>}
    <div className="mission-zone"><span>{ZONE_LAYOUTS[gameState.zone].kicker}</span><strong>{ZONE_LAYOUTS[gameState.zone].name}</strong></div>
    <div className="mission-count"><span>Préparation de la veillée</span><span>{Math.round(gameState.stepIndex/gameState.totalSteps*100)}%</span></div>
    <div className="progress-track"><div style={{width:gameState.stepIndex/gameState.totalSteps*100+'%'}}/></div>
   </div>
   {gameState.completed
    ? <button className="mission-route" onClick={()=>{setCelebrationDismissed(false);engine.current?.reset();}}>Recommencer la mission</button>
    : <button className="mission-route" onClick={guide}>{gameState.guiding?'Annuler le guidage':'Me guider vers l’objectif →'}</button>}
  </section>
  <nav className="panel zone-nav" aria-label="Niveaux et espaces de l’école"><div className="floor-label"><span>NIVEAU 0</span><strong>RDC · espaces ouverts</strong></div>{ZONE_ORDER.slice(0,3).map((id,index)=><button key={id} aria-label={ZONE_LAYOUTS[id].name} aria-current={gameState.zone===id?'page':undefined} onClick={()=>visit(id)}><span>{index+1}</span>{ZONE_LAYOUTS[id].name}</button>)}<div className="floor-label upper"><span>NIVEAU 1</span><strong>R+1</strong></div><button aria-label={ZONE_LAYOUTS.hall.name} aria-current={gameState.zone==='hall'?'page':undefined} onClick={()=>visit('hall')}><span>↑</span>{ZONE_LAYOUTS.hall.name}</button></nav>
  <div className="panel camera-controls" aria-label="Contrôles de caméra"><button aria-label="Tourner la caméra à gauche" onClick={()=>engine.current?.rotateCamera(-1)}>↶</button><span>Caméra</span><button aria-label="Tourner la caméra à droite" onClick={()=>engine.current?.rotateCamera(1)}>↷</button></div>
  <button ref={planButton} className="panel overview-button" aria-haspopup="dialog" aria-expanded={planOpen} onClick={openPlan}>◇ Plan du campus</button>
  {orientationHint&&ready&&!settings&&<aside className={`panel ${styles.orientationHint}`} aria-label="Aide de départ">
   <p>Choisis un lieu dans le plan ou suis la balise dorée de ta mission.</p>
   <button aria-label="Masquer l’aide de départ" onClick={dismissOrientation}>×</button>
  </aside>}
  {overview&&<button className={`panel ${styles.exitOverview}`} onClick={()=>{input.current.overview=false;setOverview(false);}}>↘ Revenir au personnage</button>}
  <div className="panel player-card"><span className="avatar-dot" style={{background:preferences.color,color:preferences.skin}}>●</span><div><strong>Ton avatar de Noël</strong><small>{HAIR_STYLES.find(h=>h.value===preferences.hair)?.name} · {preferences.mode==='pointer'?'Guidage souris':'Direction au clavier'}</small></div></div>
  <div className={styles.giftHud} aria-live="polite"><strong>🎁 {gameState.gifts} / 4</strong><span>{gameState.gifts===4?'Tous les cadeaux du campus sont trouvés !':gameState.giftHere?'Un cadeau est caché dans cet espace':'Explore les autres espaces pour trouver les cadeaux'}</span></div>
  <footer className="panel game-help">{!ready?'Préparation du campus…':gameState.guiding?'Suis les points dorés · Échap pour interrompre':preferences.mode==='pointer'?'Touche le sol pour avancer · Élan pour accélérer':'ZQSD / flèches pour avancer · E pour agir · Espace pour l’élan'}</footer>
  {!settings&&!overview&&gameState.canInteract&&!gameState.completed&&<button className="action-button" onClick={()=>engine.current?.interact()}><span>E</span><strong>{gameState.action}</strong></button>}
  {!settings&&preferences.mode==='keys'&&<div className="direction-pad" aria-label="Commandes tactiles">{directions.map(([label,key],i)=>key?<button key={key} aria-label={key==='arrowup'?'Avancer':key==='arrowdown'?'Reculer':key==='arrowleft'?'Gauche':'Droite'} className="panel direction" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);input.current.keys.add(key)}} onPointerUp={()=>input.current.keys.delete(key)} onPointerCancel={()=>input.current.keys.delete(key)} onLostPointerCapture={()=>input.current.keys.delete(key)}>{label}</button>:<span key={i}/>)}</div>}
  {!settings&&preferences.mode==='pointer'&&<div className="panel pointer-label">◎ <span>Clique ou touche le sol</span></div>}
  {!settings&&!overview&&ready&&<button className={styles.dashButton} disabled={!gameState.dashReady} onClick={()=>engine.current?.dash()} aria-label={gameState.dashReady?'Élan rapide':'Élan en recharge'}>⚡ <span>{gameState.dashReady?'Élan':'Recharge'}</span></button>}
  <dialog ref={planDialog} className={styles.planDialog} aria-labelledby="plan-title" onCancel={event=>{event.preventDefault();closePlan();}}>
   <header className={styles.planHeader}>
    <div><p className="eyebrow">Lomé Business School</p><h2 id="plan-title">Plan du campus</h2></div>
    <button className="close-button" aria-label="Fermer le plan" onClick={closePlan}>×</button>
   </header>
   <div className={styles.planFloor}>
    <h3>Rez-de-chaussée</h3>
    <div className={styles.planRooms}>{ZONE_ORDER.slice(0,3).map(roomCard)}</div>
   </div>
   <div className={styles.planFloor}>
    <h3>Premier étage</h3>
    <div className={styles.planRooms}>{roomCard('hall')}</div>
   </div>
   {objective&&<div className={styles.planObjective}>
    <div><small>Objectif · {ZONE_LAYOUTS[objective.zone].name}</small><strong>{objective.title}</strong></div>
    <button onClick={()=>{closePlan();guide();}}>Rejoindre l’objectif</button>
   </div>}
   <button className={styles.planPreview} onClick={previewZone}>{overview?'Revenir au personnage':'Vue d’ensemble de cette zone'}</button>
  </dialog>
  <dialog ref={dialog} className="settings-dialog" onCancel={e=>{e.preventDefault();closeSettings();}} aria-labelledby="settings-title">
   <div className="dialog-heading"><div><p className="eyebrow">À ta façon</p><h2 id="settings-title">Ton aventure, tes réglages.</h2></div><button onClick={closeSettings} className="close-button" aria-label="Fermer les paramètres">×</button></div>
   <fieldset><legend>Comment veux-tu te déplacer ?</legend><div className="control-options">{([{value:'keys',icon:'↗',name:'Directions',description:'Clavier et flèches tactiles'},{value:'pointer',icon:'◎',name:'Curseur guidé',description:'Clic ou toucher sur le sol'}] as const).map(option=><label className={'control-option '+(preferences.mode===option.value?'selected':'')} key={option.value}><input type="radio" name="control-mode" value={option.value} checked={preferences.mode===option.value} onChange={()=>update({mode:option.value})}/><span className="option-icon">{option.icon}</span><strong>{option.name}</strong><small>{option.description}</small></label>)}</div></fieldset>
   <p className="settings-tip">{preferences.mode==='pointer'?'Un clic indique une destination. Maintiens le clic pour guider en continu ; les bâtiments sont contournés automatiquement. Sur mobile, utilise ton doigt.':'Les directions suivent l’écran. Maintiens Maj pour courir ; les boutons à l’écran fonctionnent aussi au toucher.'}</p>
   <fieldset><legend>Ton avatar de Noël</legend><div className={styles.avatarPreview} aria-label={`Aperçu : carnation ${SKIN_TONES.find(t=>t.value===preferences.skin)?.name}, coiffure ${HAIR_STYLES.find(h=>h.value===preferences.hair)?.name}`}><span className={styles.previewHat} style={{background:preferences.color}}/><span className={styles.previewHair} data-hair={preferences.hair}/><span className={styles.previewFace} style={{background:preferences.skin}}><i/><i/></span><span className={styles.previewCoat} style={{background:preferences.color}}/></div></fieldset>
   <fieldset><legend>Carnation</legend><div className="swatches">{SKIN_TONES.map(tone=><button key={tone.value} aria-label={tone.name} aria-pressed={preferences.skin===tone.value} onClick={()=>update({skin:tone.value})} style={{background:tone.value}}>{preferences.skin===tone.value?'✓':''}</button>)}</div></fieldset>
   <fieldset><legend>Coiffure</legend><div className={styles.hairOptions}>{HAIR_STYLES.map(hair=><button key={hair.value} aria-pressed={preferences.hair===hair.value} onClick={()=>update({hair:hair.value})}>{hair.name}</button>)}</div></fieldset>
   <fieldset><legend>Couleur de la tenue et du bonnet</legend><div className="swatches">{colors.map(color=><button key={color.value} aria-label={color.name} aria-pressed={preferences.color===color.value} onClick={()=>update({color:color.value})} style={{background:color.value}}>{preferences.color===color.value?'✓':''}</button>)}</div></fieldset>
   <label className="setting-row"><span>Courir par défaut<small>Un pas plus rapide, avec les deux modes</small></span><input type="checkbox" checked={preferences.running} onChange={e=>update({running:e.target.checked})}/></label>
   <label className="setting-row"><span>Réduire les animations<small>Personnage et caméra plus stables</small></span><input type="checkbox" checked={preferences.reduced} onChange={e=>update({reduced:e.target.checked})}/></label>
   <label className="zoom-setting">Distance de caméra<input aria-label="Distance de caméra" type="range" min="14" max="24" step="1" value={preferences.zoom} onChange={e=>update({zoom:Number(e.target.value)})}/><span>Proche <span>Vue d’ensemble</span></span></label>
   <button className="primary-button" onClick={closeSettings}>Retour au campus →</button><p className="saved-note">Tes préférences sont conservées sur cet appareil.</p>
  </dialog>
  {!settings&&ready&&<button className="panel campus-activity" onClick={()=>launch(activity.game)}><span aria-hidden="true">{activity.icon}</span><span><small>{stamps.includes(activity.game)?'Tampon obtenu':'Défi du lieu'}</small><strong>{activity.title}</strong></span><span aria-hidden="true">→</span></button>}
  {gameState.completed&&!settings&&!celebrationDismissed&&<div className={`completion ${styles.celebration}`}><section className="panel"><p className="text-4xl">✦</p><h2>La veillée peut commencer.</h2><p>Les livres sont prêts, le préau est décoré et la grande salle est opérationnelle.</p><button className="primary-button" onClick={()=>setCelebrationDismissed(true)}>Continuer à explorer</button></section></div>}
  </>}
  </div>
  {arcade&&<div ref={arcadeRegion} tabIndex={-1} role="region" aria-label="Arcade du campus" onKeyDown={event=>{if(event.key==='Escape')closeArcade();}}><Arcade tickets={tickets} stamps={stamps} bestScores={bestScores} onReward={rewardTickets} onClose={closeArcade} initialGame={selectedGame}/></div>}
 </main>;
}

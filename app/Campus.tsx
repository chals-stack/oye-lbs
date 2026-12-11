'use client';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import {createGame,type Preferences,type GameInput,type GameState} from './game';
import {ZONE_LAYOUTS,ZONE_ORDER,type ZoneId} from './lbs-layout';
import Arcade, {type Game} from './minigames/Arcade';
const activities = {
 facade:{game:'ride',title:'Lomé Ride',icon:'🏍'},
 library:{game:'memory',title:'Mémoire des fêtes',icon:'✦'},
 preau:{game:'drop',title:'Pluie de cadeaux',icon:'🎁'},
 hall:{game:'match',title:'Éclats de Noël',icon:'❄'},
} as const;
const defaults:Preferences={mode:'keys',running:false,color:'#ce4b48',reduced:false,zoom:22};
const colors=[{value:'#ce4b48',name:'Rouge Noël'},{value:'#3d8074',name:'Vert sapin'},{value:'#537ba4',name:'Bleu glacier'}];
export default function Campus({onExit}:{onExit?:()=>void}){
 const mount=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDialogElement>(null),settingsButton=useRef<HTMLButtonElement>(null);
 const engine=useRef<ReturnType<typeof createGame>|null>(null);
 const input=useRef<GameInput>({keys:new Set(),preferences:defaults,paused:false});
 const [preferences,setPreferences]=useState(defaults),[gameState,setGameState]=useState<GameState>({zone:'facade',stepIndex:0,totalSteps:11,task:'Prendre le briefing',instruction:'Consulte le panneau lumineux près de l’entrée LBS.',action:'Lire le briefing',canInteract:false,completed:false,unlocked:['facade']}),[ready,setReady]=useState(false),[error,setError]=useState(false),[settings,setSettings]=useState(false),[overview,setOverview]=useState(false),[arcade,setArcade]=useState(false),[tickets,setTickets]=useState(0);
 useEffect(()=>{
  let prefs={...defaults,reduced:window.matchMedia('(prefers-reduced-motion: reduce)').matches};
  try{const saved=JSON.parse(localStorage.getItem('oye.preferences')??'null');if(saved){prefs={mode:saved.mode==='pointer'?'pointer':'keys',running:saved.running===true,color:colors.some(c=>c.value===saved.color)?saved.color:defaults.color,reduced:typeof saved.reduced==='boolean'?saved.reduced:prefs.reduced,zoom:typeof saved.zoom==='number'&&Number.isFinite(saved.zoom)?Math.max(14,Math.min(24,saved.zoom)):22};}}catch{/* Storage is optional. */}
  input.current.preferences=prefs;setPreferences(prefs);setTickets(Math.max(0,Number(localStorage.getItem('oye.tickets'))||0));
  try{engine.current=createGame(mount.current!,input.current,setGameState);setReady(true);}catch(e){console.error('Initialisation 3D',e);setError(true);}
  return()=>{engine.current?.dispose();engine.current=null;};
 },[]);
 function update(patch:Partial<Preferences>){const next={...input.current.preferences,...patch};engine.current?.stop();input.current.preferences=next;setPreferences(next);try{localStorage.setItem('oye.preferences',JSON.stringify(next));}catch{/* Optional storage. */}}
 function openSettings(){engine.current?.stop();input.current.paused=true;setSettings(true);dialog.current?.showModal();}
 function closeSettings(){dialog.current?.close();input.current.paused=false;setSettings(false);settingsButton.current?.focus();}
 const [selectedGame,setSelectedGame]=useState<Game>('hub');
 const [stamps,setStamps]=useState<Game[]>([]);
 const stampsRef=useRef<Game[]>([]);
 useEffect(()=>{
  try{
   const saved:unknown=JSON.parse(localStorage.getItem('oye.stamps')??'[]');
   if(Array.isArray(saved)){
    const restored=Object.values(activities).map(item=>item.game).filter(game=>saved.includes(game));
    stampsRef.current=restored;
    setStamps(restored);
   }
  }catch{/* Storage is optional. */}
 },[]);
 const activity=activities[gameState.zone];
 function launch(game:Game){engine.current?.stop();input.current.paused=true;setSelectedGame(game);setArcade(true);}
 function openArcade(){launch('hub');}
 function closeArcade(){input.current.paused=false;setArcade(false);}
 function rewardTickets(amount:number,game:Game){
  if(!stampsRef.current.includes(game)){
   stampsRef.current=[...stampsRef.current,game];
   setStamps(stampsRef.current);
   try{localStorage.setItem('oye.stamps',JSON.stringify(stampsRef.current));}catch{/* Storage is optional. */}
  }
  setTickets(value=>{const next=value+amount;try{localStorage.setItem('oye.tickets',String(next));}catch{}return next;});
 }
 const directions=[['',''],['↑','arrowup'],['',''],['←','arrowleft'],['↓','arrowdown'],['→','arrowright']];
 function visit(zone:ZoneId){input.current.overview=false;setOverview(false);engine.current?.goToZone(zone);}
 return <main className="game relative">
  <div ref={mount} className="absolute inset-0" aria-label="Campus de Noël en 3D"/>
  <header className="game-header"><div className="panel brand"><span className="text-4xl font-black tracking-tighter">oye<span className="text-red-400">.</span></span><span className="brand-subtitle">LBS · Lomé</span></div><div className="header-actions"><Link href="/esport" className="panel arcade-button arena-entry">E-sport</Link>{onExit&&<button aria-label="Retour au village" onClick={onExit} className="panel arcade-button">← <span>Village</span></button>}<button aria-label={`Mini-jeux, ${tickets} tickets`} onClick={openArcade} className="panel arcade-button">▦ <span>Mini-jeux</span><small>{tickets}</small></button><button aria-label="Paramètres" ref={settingsButton} onClick={openSettings} className="panel settings-button" aria-haspopup="dialog" aria-expanded={settings}>⚙ <span>Paramètres</span></button></div></header>
  <section className="panel mission"><p className="eyebrow">Mission · étape {Math.min(gameState.stepIndex+1,gameState.totalSteps)} / {gameState.totalSteps}</p><h1>{gameState.task}</h1><p className="mission-description">{gameState.instruction}</p><button className="mission-route" onClick={()=>engine.current?.goToObjective()}>Me guider vers l’objectif →</button><div className="mission-zone"><span>{ZONE_LAYOUTS[gameState.zone].kicker}</span><strong>{ZONE_LAYOUTS[gameState.zone].name}</strong></div><div className="mission-count"><span aria-live="polite">Préparation de la veillée</span><span>{Math.round(gameState.stepIndex/gameState.totalSteps*100)}%</span></div><div className="progress-track"><div style={{width:gameState.stepIndex/gameState.totalSteps*100+'%'}}/></div></section>
  <nav className="panel zone-nav" aria-label="Niveaux et espaces de l’école"><div className="floor-label"><span>NIVEAU 0</span><strong>RDC · espaces ouverts</strong></div>{ZONE_ORDER.slice(0,3).map((id,index)=><button key={id} aria-label={ZONE_LAYOUTS[id].name} aria-current={gameState.zone===id?'page':undefined} onClick={()=>visit(id)}><span>{index+1}</span>{ZONE_LAYOUTS[id].name}</button>)}<div className="floor-label upper"><span>NIVEAU 1</span><strong>R+1</strong></div><button aria-label={ZONE_LAYOUTS.hall.name} aria-current={gameState.zone==='hall'?'page':undefined} onClick={()=>visit('hall')}><span>↑</span>{ZONE_LAYOUTS.hall.name}</button></nav>
  <div className="panel camera-controls" aria-label="Contrôles de caméra"><button aria-label="Tourner la caméra à gauche" onClick={()=>engine.current?.rotateCamera(-1)}>↶</button><span>Caméra</span><button aria-label="Tourner la caméra à droite" onClick={()=>engine.current?.rotateCamera(1)}>↷</button></div>
  <button className="panel overview-button" aria-pressed={overview} onClick={()=>{engine.current?.stop();input.current.overview=!overview;setOverview(!overview);}}>{overview?'↘ Revenir au personnage':'↗ Voir toute l’école'}</button>
  <div className="panel player-card"><span className="avatar-dot" style={{background:preferences.color}}>✦</span><div><strong>Explorateur d’hiver</strong><small>{preferences.running?'Petite course':'Balade tranquille'} · {preferences.mode==='pointer'?'Guidage souris':'Direction au clavier'}</small></div></div>
  <footer className="panel game-help">{!ready?'Préparation du campus…':preferences.mode==='pointer'?'Clique pour te déplacer · Approche la balise · E pour agir':'ZQSD / WASD / flèches · Maj pour courir · E pour agir'}</footer>
  {!settings&&gameState.canInteract&&!gameState.completed&&<button className="action-button" onClick={()=>engine.current?.interact()}><span>E</span><strong>{gameState.action}</strong></button>}
  {!settings&&preferences.mode==='keys'&&<div className="direction-pad" aria-label="Commandes tactiles">{directions.map(([label,key],i)=>key?<button key={key} aria-label={key==='arrowup'?'Avancer':key==='arrowdown'?'Reculer':key==='arrowleft'?'Gauche':'Droite'} className="panel direction" onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);input.current.keys.add(key)}} onPointerUp={()=>input.current.keys.delete(key)} onPointerCancel={()=>input.current.keys.delete(key)} onLostPointerCapture={()=>input.current.keys.delete(key)}>{label}</button>:<span key={i}/>)}</div>}
  {!settings&&preferences.mode==='pointer'&&<div className="panel pointer-label">◎ <span>Clique ou touche le sol</span></div>}
  <dialog ref={dialog} className="settings-dialog" onCancel={e=>{e.preventDefault();closeSettings();}} aria-labelledby="settings-title">
   <div className="dialog-heading"><div><p className="eyebrow">À ta façon</p><h2 id="settings-title">Ton aventure, tes réglages.</h2></div><button onClick={closeSettings} className="close-button" aria-label="Fermer les paramètres">×</button></div>
   <fieldset><legend>Comment veux-tu te déplacer ?</legend><div className="control-options">{([{value:'keys',icon:'↗',name:'Directions',description:'Clavier et flèches tactiles'},{value:'pointer',icon:'◎',name:'Curseur guidé',description:'Clic ou toucher sur le sol'}] as const).map(option=><label className={'control-option '+(preferences.mode===option.value?'selected':'')} key={option.value}><input type="radio" name="control-mode" value={option.value} checked={preferences.mode===option.value} onChange={()=>update({mode:option.value})}/><span className="option-icon">{option.icon}</span><strong>{option.name}</strong><small>{option.description}</small></label>)}</div></fieldset>
   <p className="settings-tip">{preferences.mode==='pointer'?'Un clic indique une destination. Maintiens le clic pour guider en continu ; les bâtiments sont contournés automatiquement. Sur mobile, utilise ton doigt.':'Les directions suivent l’écran. Maintiens Maj pour courir ; les boutons à l’écran fonctionnent aussi au toucher.'}</p>
   <fieldset><legend>La couleur de ton manteau</legend><div className="swatches">{colors.map(color=><button key={color.value} aria-label={color.name} aria-pressed={preferences.color===color.value} onClick={()=>update({color:color.value})} style={{background:color.value}}>{preferences.color===color.value?'✓':''}</button>)}</div></fieldset>
   <label className="setting-row"><span>Courir par défaut<small>Un pas plus rapide, avec les deux modes</small></span><input type="checkbox" checked={preferences.running} onChange={e=>update({running:e.target.checked})}/></label>
   <label className="setting-row"><span>Réduire les animations<small>Personnage et caméra plus stables</small></span><input type="checkbox" checked={preferences.reduced} onChange={e=>update({reduced:e.target.checked})}/></label>
   <label className="zoom-setting">Distance de caméra<input aria-label="Distance de caméra" type="range" min="14" max="24" step="1" value={preferences.zoom} onChange={e=>update({zoom:Number(e.target.value)})}/><span>Proche <span>Vue d’ensemble</span></span></label>
   <button className="primary-button" onClick={closeSettings}>Retour au campus →</button><p className="saved-note">Tes préférences sont conservées sur cet appareil.</p>
  </dialog>
  {gameState.completed&&!settings&&<div className="completion"><section className="panel"><p className="text-4xl">✦</p><p className="eyebrow">Mission terminée</p><h2>La veillée peut commencer.</h2><p>Les livres sont prêts, le préau est décoré et la grande salle est opérationnelle.</p><button className="primary-button" onClick={()=>engine.current?.reset()}>Recommencer la mission</button></section></div>}
  {!arcade&&!settings&&!gameState.completed&&ready&&<button className="panel campus-activity" onClick={()=>launch(activity.game)}><span aria-hidden="true">{activity.icon}</span><span><small>{stamps.includes(activity.game)?'Tampon obtenu':'Défi du lieu'}</small><strong>{activity.title}</strong></span><span aria-hidden="true">→</span></button>}
  {arcade&&<Arcade tickets={tickets} stamps={stamps} onReward={rewardTickets} onClose={closeArcade} initialGame={selectedGame}/>}
  {error&&<div className="completion"><section className="panel"><h2>La 3D est indisponible</h2><p>Active l’accélération graphique de ton navigateur, puis recharge la page.</p></section></div>}
 </main>;
}

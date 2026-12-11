'use client';
import Link from 'next/link';
import {useEffect,useRef,useState} from 'react';
import MatchThree from './MatchThree';
import LomeRide from './LomeRide';
import MemoryGame from './MemoryGame';
import GiftDrop from './GiftDrop';
import './arcade-launch.css';

export type Game='hub'|'match'|'ride'|'memory'|'drop';
export default function Arcade({tickets,onReward,onClose,standalone=false,initialGame='hub',stamps=[]}:{tickets:number;onReward:(amount:number,game:Game)=>void;onClose:()=>void;standalone?:boolean;initialGame?:Game;stamps?:Game[]}){
 const [game,setGame]=useState<Game>(initialGame),[toast,setToast]=useState('');
 const toastTimer=useRef<number | undefined>(undefined);
 useEffect(()=>()=>window.clearTimeout(toastTimer.current),[]);
 const back=()=>{
  window.clearTimeout(toastTimer.current);
  setToast('');
  if(initialGame==='hub')setGame('hub');else onClose();
 };
 const now=new Date();let christmas=new Date(now.getFullYear(),11,24,18);if(now>christmas)christmas=new Date(now.getFullYear()+1,11,24,18);const days=Math.max(0,Math.ceil((christmas.getTime()-now.getTime())/86400000));
 function reward(amount:number,label:string){
  onReward(amount,game);
  setToast(`+${amount} tickets · ${stamps.includes(game)?label:'Tampon obtenu'}`);
  window.clearTimeout(toastTimer.current);
  toastTimer.current=window.setTimeout(()=>setToast(''),2200);
 }
 if(game==='match')return <div className="arcade-overlay"><MatchThree onBack={back} onReward={()=>reward(3,'Puzzle terminé')}/>{toast&&<div className="arcade-toast">{toast}</div>}</div>;
 if(game==='ride')return <div className="arcade-overlay"><LomeRide onBack={back} onReward={()=>reward(4,'Course réussie')}/>{toast&&<div className="arcade-toast">{toast}</div>}</div>;
 if(game==='memory')return <div className="arcade-overlay"><MemoryGame onBack={back} onReward={()=>reward(2,'Mémoire terminée')}/>{toast&&<div className="arcade-toast">{toast}</div>}</div>;
 if(game==='drop')return <div className="arcade-overlay"><GiftDrop onBack={back} onReward={()=>reward(3,'Collecte réussie')}/>{toast&&<div className="arcade-toast">{toast}</div>}</div>;
 return <div className="arcade-overlay"><section className={'arcade-hub '+(standalone?'standalone':'')}><div className="village-snow" aria-hidden="true">✦　·　❄　·　✦　·　❄　·　✦</div><header className="arcade-header"><div><p className="eyebrow">oye · Le village de Noël LBS</p><h2>À toi de jouer.</h2><p>Quatre mini-jeux, une progression commune et tout le campus en fête.</p></div><div className="arcade-actions"><span className="countdown"><b>J-{days}</b><small>avant la veillée</small></span><span className="ticket-count">✦ {tickets} tickets</span><button onClick={onClose}>{standalone?'Campus 3D →':'Fermer ×'}</button></div></header>
 <section className="arcade-passport" aria-label="Carnet des défis">
  <h3>{stamps.length===4?'Carnet complété':`Carnet des défis · ${stamps.length}/4`}</h3>
  <p className="arcade-passport-help">Réussis les quatre activités pour compléter le carnet.</p>
  <ul>
   {([['ride','Parvis'],['memory','Bibliothèque'],['drop','Préau'],['match','Grande salle']] as const).map(([id,label])=>
    <li key={id} data-earned={stamps.includes(id)}>{stamps.includes(id)?'✓':'○'} {label}</li>
   )}
  </ul>
 </section>
 <Link href="/esport" className="arcade-arena-link"><span><strong>Oye Arena</strong><small>Sprint chronométré et défis entre amis</small></span><span aria-hidden="true">↗</span></Link>
 <div className="game-cards village-grid">
  <button className="game-card match-card" onClick={()=>setGame('match')}><span className="game-card-number">01</span><div className="game-card-art"><i>✦</i><i>◆</i><i>●</i><i>▲</i><i>❄</i></div><div><span>Puzzle · 3 min</span><h3>Éclats de Noël</h3><p>Aligne les décorations et complète la commande de fête de LBS.</p><strong>Jouer maintenant →</strong></div></button>
  <button className="game-card ride-card" onClick={()=>setGame('ride')}><span className="game-card-number">02</span><div className="ride-card-art"><span>LOMÉ</span><div>🏍</div></div><div><span>Course · 35 sec</span><h3>Lomé Ride</h3><p>Atteins l’arrivée sans perdre tes trois vies.</p><strong>Démarrer la course →</strong></div></button>
  <button className="game-card memory-card" onClick={()=>setGame('memory')}><span className="game-card-number">03</span><div className="memory-card-art"><i>🎄</i><i>?</i><i>⭐</i><i>?</i></div><div><span>Mémoire · 2 min</span><h3>Mémoire des fêtes</h3><p>Retourne les cartes et retrouve les huit paires du village.</p><strong>Retourner les cartes →</strong></div></button>
  <button className="game-card drop-card" onClick={()=>setGame('drop')}><span className="game-card-number">04</span><div className="drop-card-art"><span>🎁</span><i>⭐</i><b>LBS</b></div><div><span>Adresse · 30 sec</span><h3>Pluie de cadeaux</h3><p>Déplace le panier, sauve les cadeaux et évite le charbon.</p><strong>Lancer la collecte →</strong></div></button>
 </div><footer className="arcade-footer"><span>Clavier, souris et tactile</span><span>Progression enregistrée sur cet appareil</span></footer></section></div>;
}

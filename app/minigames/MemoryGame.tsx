'use client';
import {useEffect,useMemo,useState} from 'react';

const symbols=['🎄','🎁','⭐','🔔','🧣','🍪','🦌','❄️'];
type Card={id:number;symbol:string;matched:boolean};
function shuffled(){return [...symbols,...symbols].map((symbol,id)=>({id,symbol,matched:false})).sort(()=>Math.random()-.5);}

export default function MemoryGame({onBack,onReward}:{onBack:()=>void;onReward:(score:number)=>void}){
 const [cards,setCards]=useState<Card[]>(()=>shuffled()),[open,setOpen]=useState<number[]>([]),[moves,setMoves]=useState(0),[seconds,setSeconds]=useState(0),[locked,setLocked]=useState(false),[rewarded,setRewarded]=useState(false);
 const done=cards.every(card=>card.matched),pairs=cards.filter(card=>card.matched).length/2;
 const stars=useMemo(()=>done?(moves<=12?3:moves<=18?2:1):0,[done,moves]);
 useEffect(()=>{if(done)return;const timer=window.setInterval(()=>setSeconds(value=>value+1),1000);return()=>window.clearInterval(timer);},[done]);
 useEffect(()=>{if(done&&!rewarded){setRewarded(true);onReward(Math.max(500,3000-moves*80-seconds*5));}},[done,rewarded,onReward,moves,seconds]);
 function choose(index:number){if(locked||cards[index].matched||open.includes(index)||done)return;const next=[...open,index];setOpen(next);if(next.length<2)return;setMoves(value=>value+1);setLocked(true);const [a,b]=next;if(cards[a].symbol===cards[b].symbol){window.setTimeout(()=>{setCards(value=>value.map((card,i)=>i===a||i===b?{...card,matched:true}:card));setOpen([]);setLocked(false);},350);}else window.setTimeout(()=>{setOpen([]);setLocked(false);},700);}
 function restart(){setCards(shuffled());setOpen([]);setMoves(0);setSeconds(0);setLocked(false);setRewarded(false);}
 return <section className="mini-game memory-game"><header className="mini-game-header"><button className="mini-back" onClick={onBack}>← Village</button><div><p className="eyebrow">Mémoire · 16 cartes</p><h2>Mémoire des fêtes</h2></div><button className="mini-restart" onClick={restart}>↻ Rejouer</button></header><div className="memory-layout"><div className="memory-copy"><span className="mini-kicker">Défi express</span><h3>Retrouve les 8 paires</h3><p>Mémorise les décorations du campus et termine avec le moins de coups possible.</p><div className="memory-stats"><span><small>Paires</small><strong>{pairs}/8</strong></span><span><small>Coups</small><strong>{moves}</strong></span><span><small>Temps</small><strong>{seconds}s</strong></span></div></div><div className="memory-board">{cards.map((card,index)=>{const shown=card.matched||open.includes(index);return <button key={card.id} aria-label={shown?card.symbol:'Carte cachée'} aria-pressed={shown} className={card.matched?'is-matched':''} onClick={()=>choose(index)}><span className="memory-back">oye.</span><span className="memory-face">{card.symbol}</span></button>})}</div></div>{done&&<div className="mini-result"><div><span>{'★'.repeat(stars)}{'☆'.repeat(3-stars)}</span><h3>Tout est retrouvé !</h3><p>{moves} coups en {seconds} secondes · +2 tickets Oye</p><button onClick={restart}>Rejouer</button></div></div>}</section>;
}

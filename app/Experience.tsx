'use client';
import {useEffect,useState} from 'react';
import Campus from './Campus';
import Arcade from './minigames/Arcade';

export default function Experience(){
 const [mode,setMode]=useState<'village'|'campus'>('village'),[tickets,setTickets]=useState(0);
 useEffect(()=>{setTickets(Math.max(0,Number(localStorage.getItem('oye.tickets'))||0));},[]);
 function reward(amount:number){setTickets(value=>{const next=value+amount;try{localStorage.setItem('oye.tickets',String(next));}catch{}return next;});}
 if(mode==='campus')return <Campus onExit={()=>setMode('village')}/>;
 return <Arcade tickets={tickets} onReward={reward} onClose={()=>setMode('campus')} standalone/>;
}

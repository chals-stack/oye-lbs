'use client';

import {useEffect, useRef, useState} from 'react';
import {useI18n} from '../i18n/provider';
import {play} from '../audio';
import {recordStars} from './round';
import {armCountdown} from './countdown';
import {BellIcon} from './GameIcons';

type Phase = 'intro' | 'count' | 'play' | 'results';
type Target = {id: number; x: number; y: number; vx: number};

const GOAL = 6;
const ROUND_SECONDS = 12;

export default function Snowball({onBack, onReward, onResult}: {onBack: () => void; onReward: (score: number) => void; onResult:(score:number)=>void}) {
  const {t} = useI18n();
  const [phase, setPhase] = useState<Phase>('intro');
  const [count, setCount] = useState(3);
  const [score, setScore] = useState(0);
  const [shots,setShots]=useState(0);
  const [left, setLeft] = useState(ROUND_SECONDS);
  const [targets, setTargets] = useState<Target[]>([]);
  const [aim, setAim] = useState(0.5);
  const [shake, setShake] = useState(false);
  const [board, setBoard] = useState<{name: string; score: number}[]>([]);
  const scoreRef = useRef(0);
  const shotsRef=useRef(0);
  const lastShot=useRef(-Infinity);
  const rewarded = useRef(false);
  const live = useRef<Target[]>([]);
  const aimRef = useRef(0.5);
  const throwRef = useRef<(x: number) => void>(() => {});
  const reward = useRef(onReward);
  const result=useRef(onResult);
  const cancelCountdown = useRef<(() => void)|undefined>(undefined);
  useEffect(() => { reward.current = onReward;result.current=onResult; }, [onReward,onResult]);
  useEffect(() => () => cancelCountdown.current?.(), []);

  useEffect(() => {
    if (phase !== 'play') return;
    let frame = 0;
    let last = performance.now();
    let remain = ROUND_SECONDS;
    function finish() {
      setPhase('results');
      result.current(scoreRef.current);
      if (scoreRef.current >= GOAL && !rewarded.current) {
        rewarded.current = true;
        play('win');
        reward.current(scoreRef.current);
      }
      void fetch('/api/scores?game=snowball').then(response => response.json()).then(data => {
        if (Array.isArray(data.rows)) setBoard(data.rows.filter((row: {name?: string; score?: number}) => typeof row.name === 'string' && typeof row.score === 'number').slice(0, 5));
      }).catch(() => setBoard([]));
    }
    function loop(now: number) {
      const dt = Math.min(0.12, (now - last) / 1000);
      last = now;
      remain -= dt;
      const rush = 1 + (ROUND_SECONDS - remain) / ROUND_SECONDS;
      for (const target of live.current) {
        target.x += target.vx * rush * dt;
        if (target.x < 0.1 || target.x > 0.9) target.vx *= -1;
        target.x = Math.min(0.9, Math.max(0.1, target.x));
      }
      setTargets(live.current.map(target => ({...target})));
      setLeft(Math.max(0, Math.ceil(remain)));
      if (remain <= 0) finish();
      else frame = requestAnimationFrame(loop);
    }
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  function begin() {
    cancelCountdown.current?.();
    scoreRef.current = 0;
    shotsRef.current=0;
    lastShot.current=-Infinity;
    rewarded.current = false;
    setScore(0);
    setShots(0);
    setLeft(ROUND_SECONDS);
    live.current = [{id: 1, x: 0.5, y: 0.28, vx: 0.18}, {id: 2, x: 0.22, y: 0.48, vx: -0.16}];
    cancelCountdown.current=armCountdown(setCount,setPhase,()=>setTargets(live.current.map(target=>({...target}))));
  }

  function hit(id: number) {
    if (phase !== 'play' || !live.current.some(target=>target.id===id)) return;
    play('gift');
    setShake(true);
    window.setTimeout(() => setShake(false), 160);
    scoreRef.current += 1;
    setScore(scoreRef.current);
    live.current = live.current.map(target => target.id === id ? {...target, x: 0.15 + ((target.id * 37) % 70) / 100, vx: -Math.sign(target.vx || 1) * Math.min(0.45, Math.abs(target.vx) * 1.08)} : target);
    setTargets(live.current.map(target => ({...target})));
  }

  function registerShot(){
    const now=performance.now();
    if(now-lastShot.current<180)return false;
    lastShot.current=now;
    shotsRef.current++;
    setShots(shotsRef.current);
    return true;
  }

  function throwAt(x: number,y?:number) {
    if(phase!=='play'||!registerShot())return;
    const nearest = live.current.reduce<{id: number; gap: number} | null>((best, target) => {
      const gap = y===undefined?Math.abs(target.x-x):Math.hypot(target.x-x,target.y-y);
      if (!best || gap < best.gap) return {id: target.id, gap};
      return best;
    }, null);
    if (nearest && nearest.gap < (y === undefined ? 0.1 : 0.12)) hit(nearest.id);
    else play('hit');
  }

  useEffect(() => {
    throwRef.current = throwAt;
    function key(event: KeyboardEvent) {
      if (phase !== 'play') return;
      if (event.key === 'ArrowLeft' || event.key.toLowerCase() === 'q') {
        event.preventDefault();
        aimRef.current = Math.max(0.08, aimRef.current - 0.08);
        setAim(aimRef.current);
      }
      if (event.key === 'ArrowRight' || event.key.toLowerCase() === 'd') {
        event.preventDefault();
        aimRef.current = Math.min(0.92, aimRef.current + 0.08);
        setAim(aimRef.current);
      }
      if (event.code === 'Space') {
        event.preventDefault();
        throwRef.current(aimRef.current);
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
    // throwAt reads refs, so the listener stays current without retriggering the effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  function aimFromPointer(event: React.PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    const y = (event.clientY - box.top) / box.height;
    aimRef.current = Math.min(0.92, Math.max(0.08, x));
    setAim(aimRef.current);
    if (event.type === 'pointerdown') throwAt(x,y);
  }

  const stars = recordStars('snowball',score);
  return <section className={'mini-game snow-game' + (shake ? ' is-shaking' : '')}>
    <header className="mini-game-header">
      <button className="mini-back" onClick={onBack}>{t.arcade.back}</button>
      <div><p className="eyebrow">{t.games.snowball.detail}</p><h2 tabIndex={-1}>{t.games.snowball.title}</h2></div>
      <button className="mini-restart" onClick={begin}>{t.arcade.replay}</button>
    </header>
    <p className="goal-chip">{t.games.snowball.goal}</p>
    {phase === 'intro' && <div className="round-card">
      <p className="eyebrow">{t.round.rules}</p>
      <p>{t.games.snowball.goal}</p>
      <p>{t.round.play}</p>
      <button className="primary-button" onClick={begin}>{t.round.play}</button>
    </div>}
    {phase === 'count' && <p className="round-count" role="status" aria-label={t.round.countdown}>{count}</p>}
    {phase === 'play' && <div className="snow-field" onPointerDown={aimFromPointer} onPointerMove={aimFromPointer}>
      <p className="snow-hud"><strong>{score}/{GOAL}</strong><span>{left}s</span></p>
      <i className="snow-aim" style={{left: aim * 100 + '%'}}/>
      {targets.map(target => <button key={target.id} className="snow-target" aria-label={t.memory.cards.bell} style={{left: target.x * 100 + '%', top: target.y * 100 + '%'}} onPointerDown={event=>event.stopPropagation()} onClick={event => { event.stopPropagation(); if(registerShot())hit(target.id); }}><BellIcon/></button>)}
    </div>}
    {phase === 'results' && <div className="round-card" role="region" aria-label={t.round.results}>
      <p className="star-row" aria-label={t.round.stars(stars)}><b>{'★'.repeat(stars)}</b><span>{'☆'.repeat(3 - stars)}</span></p>
      <h3>{score} / {GOAL}</h3>
      <p>{t.round.accuracy(shots?Math.round(score/shots*100):0)}</p>
      <p>{t.games.snowball.goal}</p>
      <h4>{t.round.leaderboard}</h4>
      {board.length === 0 ? <p>{t.round.emptyBoard}</p> : <ol>{board.map(row => <li key={row.name + row.score}>{row.name} · {row.score}</li>)}</ol>}
      <button className="primary-button" onClick={begin}>{t.round.again}</button>
    </div>}
  </section>;
}

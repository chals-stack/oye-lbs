'use client';

import {useEffect, useRef, useState} from 'react';
import {useI18n} from '../i18n/provider';
import {play} from '../audio';
import {recordStars} from './round';
import {armCountdown} from './countdown';
import {GiftIcon} from './GameIcons';

type Phase = 'intro' | 'count' | 'play' | 'results';
type Present = {id: number; x: number; y: number; speed: number};

const GOAL = 8;
const ROUND_SECONDS = 12;

export default function PresentCatch({onBack, onReward, onResult}: {onBack: () => void; onReward: (score: number) => void; onResult:(score:number)=>void}) {
  const {t} = useI18n();
  const [phase, setPhase] = useState<Phase>('intro');
  const [count, setCount] = useState(3);
  const [score, setScore] = useState(0);
  const [left, setLeft] = useState(ROUND_SECONDS);
  const [presents, setPresents] = useState<Present[]>([]);
  const [shake, setShake] = useState(false);
  const scoreRef = useRef(0);
  const rewarded = useRef(false);
  const live = useRef<Present[]>([]);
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
    let spawn = 0.2;
    let nextId = 1;
    live.current = [];
    function loop(now: number) {
      const dt = Math.min(0.12, (now - last) / 1000);
      last = now;
      remain -= dt;
      const rush = 1 + (ROUND_SECONDS - remain) / 8;
      spawn -= dt;
      if (spawn <= 0 && live.current.length < 4) {
        live.current.push({id: nextId++, x: 0.12 + ((nextId * 53) % 76) / 100, y: -0.05, speed: 0.28 * rush});
        spawn = Math.max(0.38, 0.85 / rush);
      }
      for (const present of live.current) present.y += present.speed * dt;
      live.current = live.current.filter(present => present.y <= 1.05);
      setPresents(live.current.map(present => ({...present})));
      setLeft(Math.max(0, Math.ceil(remain)));
      if (remain <= 0) {
        setPhase('results');
        result.current(scoreRef.current);
        if (scoreRef.current >= GOAL && !rewarded.current) {
          rewarded.current = true;
          play('win');
          reward.current(scoreRef.current);
        }
        return;
      }
      frame = requestAnimationFrame(loop);
    }
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [phase]);

  function begin() {
    cancelCountdown.current?.();
    scoreRef.current = 0;
    rewarded.current = false;
    setScore(0);
    setPresents([]);
    setLeft(ROUND_SECONDS);
    live.current = [];
    cancelCountdown.current=armCountdown(setCount,setPhase,()=>{});
  }

  function catchPresent(id: number) {
    if (phase !== 'play' || !live.current.some(present=>present.id===id)) return;
    play('gift');
    setShake(true);
    window.setTimeout(() => setShake(false), 140);
    scoreRef.current += 1;
    setScore(scoreRef.current);
    live.current = live.current.filter(present => present.id !== id);
    setPresents(live.current.map(present => ({...present})));
  }

  const stars = recordStars('catch',score);
  return <section className={'mini-game catch-game' + (shake ? ' is-shaking' : '')}>
    <header className="mini-game-header">
      <button className="mini-back" onClick={onBack}>{t.arcade.back}</button>
      <div><p className="eyebrow">{t.games.catch.detail}</p><h2 tabIndex={-1}>{t.games.catch.title}</h2></div>
      <button className="mini-restart" onClick={begin}>{t.arcade.replay}</button>
    </header>
    <p className="goal-chip">{t.games.catch.goal}</p>
    {phase === 'intro' && <div className="round-card">
      <p className="eyebrow">{t.round.rules}</p>
      <p>{t.games.catch.goal}</p>
      <button className="primary-button" onClick={begin}>{t.round.play}</button>
    </div>}
    {phase === 'count' && <p className="round-count" role="status" aria-label={t.round.countdown}>{count}</p>}
    {phase === 'play' && <div className="catch-field">
      <p className="snow-hud"><strong>{score}/{GOAL}</strong><span>{left}s</span></p>
      {presents.map(present => <button key={present.id} className="catch-present" aria-label={t.games.catch.title} style={{left: present.x * 100 + '%', top: present.y * 100 + '%'}} onClick={() => catchPresent(present.id)}><GiftIcon/></button>)}
    </div>}
    {phase === 'results' && <div className="round-card" role="region" aria-label={t.round.results}>
      <p className="star-row" aria-label={t.round.stars(stars)}><b>{'★'.repeat(stars)}</b><span>{'☆'.repeat(3 - stars)}</span></p>
      <h3>{score} / {GOAL}</h3>
      <button className="primary-button" onClick={begin}>{t.round.again}</button>
    </div>}
  </section>;
}

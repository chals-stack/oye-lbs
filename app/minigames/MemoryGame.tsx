'use client';

import {useEffect, useRef, useState} from 'react';
import MiniRecord from './MiniRecord';
import {useI18n} from '../i18n/provider';
import {formatNumber} from '../i18n/locale';
import {play} from '../audio';
import {recordStars} from './round';
import {armCountdown, type ShellPhase} from './countdown';

function now() {
  return performance.now();
}

const symbols = [
  {icon: '🎄', id: 'tree'}, {icon: '🎁', id: 'gift'},
  {icon: '⭐', id: 'star'}, {icon: '🔔', id: 'bell'},
  {icon: '🧣', id: 'scarf'}, {icon: '🍪', id: 'cookie'},
  {icon: '🦌', id: 'reindeer'}, {icon: '❄️', id: 'flake'},
] as const;
type Card = {id: number; symbol: typeof symbols[number]; matched: boolean};

function shuffled() {
  const cards: Card[] = [...symbols, ...symbols].map((symbol, id) => ({id, symbol, matched: false}));
  for (let index = cards.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [cards[index], cards[other]] = [cards[other], cards[index]];
  }
  return cards;
}

export default function MemoryGame({onBack, onReward, onResult, bestScore}: {onBack: () => void; onReward: (score: number) => void; onResult:(score:number)=>void; bestScore?: number}) {
  const {t, locale} = useI18n();
  const [cards, setCards] = useState(shuffled);
  const [open, setOpen] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [score, setScore] = useState(0);
  const [shell, setShell] = useState<ShellPhase>('intro');
  const [count, setCount] = useState(3);
  const timer = useRef<number | undefined>(undefined);
  const cancelCount = useRef<(() => void) | undefined>(undefined);
  const startTime = useRef(0);
  const selection = useRef<number[]>([]);
  const pairs = cards.filter(card => card.matched).length / 2;
  const done = pairs === symbols.length;
  const stars = moves <= 12 ? 3 : moves <= 18 ? 2 : 1;

  useEffect(() => () => { window.clearTimeout(timer.current); cancelCount.current?.(); }, []);
  useEffect(() => {
    if (!started || done) return;
    const interval = window.setInterval(() => setSeconds(Math.floor((now() - startTime.current) / 1000)), 250);
    return () => window.clearInterval(interval);
  }, [started, done]);

  function begin() {
    cancelCount.current?.();
    window.clearTimeout(timer.current);
    startTime.current = 0;
    selection.current = [];
    setCards(shuffled());
    setOpen([]);
    setMoves(0);
    setSeconds(0);
    setScore(0);
    setStarted(false);
    setFeedback('');
    cancelCount.current = armCountdown(setCount, setShell, () => {});
  }

  function choose(index: number) {
    if (shell !== 'play' || selection.current.length === 2 || cards[index].matched || selection.current.includes(index)) return;
    if (!startTime.current) {
      startTime.current = now();
      setStarted(true);
    }
    const next = [...selection.current, index];
    selection.current = next;
    setOpen(next);
    setFeedback('');
    if (next.length !== 2) return;
    setMoves(moves + 1);
    const [first, second] = next;
    const pair = cards[first].symbol === cards[second].symbol;
    timer.current = window.setTimeout(() => {
      if (pair) {
        setCards(cards.map((card, i) => i === first || i === second ? {...card, matched: true} : card));
        setFeedback(t.memory.found);
        play('tap');
        if (pairs + 1 === symbols.length) {
          const elapsed = Math.floor((now() - startTime.current) / 1000);
          setSeconds(elapsed);
          const result = Math.max(500, 3000 - (moves + 1) * 80 - elapsed * 5);
          setScore(result);
          onResult(result);
          play('win');
          onReward(result);
        }
      } else { setFeedback(t.memory.miss); play('hit'); }
      selection.current = [];
      setOpen([]);
    }, pair ? 280 : 420);
  }

  const roundStars = done ? recordStars('memory',score) : 0;
  return <section className="mini-game memory-game">
    <header className="mini-game-header">
      <button className="mini-back" onClick={onBack}>{t.arcade.back}</button>
      <div><p className="eyebrow">{t.memory.eyebrow}</p><h2 tabIndex={-1}>{t.games.memory.title}</h2></div>
      <button className="mini-restart" onClick={begin}>{t.arcade.replay}</button>
    </header>
    <div className="memory-layout">
      <div className="memory-copy">
        <span className="mini-kicker">{t.memory.kicker}</span>
        <h3>{t.memory.headline}</h3>
        <p>{t.memory.help}</p>
        <div className="memory-stats">
          <span><small>{t.memory.pairs}</small><strong>{pairs}/8</strong></span>
          <span><small>{t.memory.moves}</small><strong>{moves}</strong></span>
          <span><small>{t.memory.time}</small><strong>{seconds}s</strong></span>
        </div>
        <MiniRecord score={bestScore}/>
      </div>
      {shell === 'intro' && <div className="round-card">
        <p className="eyebrow">{t.round.rules}</p>
        <p>{t.memory.help}</p>
        <button className="primary-button" onClick={begin}>{t.round.play}</button>
      </div>}
      {shell === 'count' && <p className="round-count" role="status" aria-label={t.round.countdown}>{count}</p>}
      {shell === 'play' && <div className="memory-board" aria-label="Cartes de mémoire">
        {cards.map((card, index) => {
          const shown = card.matched || open.includes(index);
          return <button key={card.id} aria-label={shown ? t.memory.cards[card.symbol.id] : t.memory.hidden} aria-pressed={shown}
            aria-disabled={card.matched || open.length === 2} className={card.matched ? 'is-matched' : ''} onClick={() => choose(index)}>
            <span className="memory-back" aria-hidden="true">oye.</span>
            <span className="memory-face" aria-hidden="true">{card.symbol.icon}</span>
          </button>;
        })}
      </div>}
    </div>
    <span className="sr-only" role="status">{feedback}</span>
    {done && shell === 'play' && <div className="mini-result" role="region" aria-label={t.round.results}><div>
      <p className="star-row" aria-label={t.round.stars(roundStars)}><b>{'★'.repeat(roundStars)}</b><span>{'☆'.repeat(3 - roundStars)}</span></p>
      <span aria-label={t.memory.stars(stars)}>{'★'.repeat(stars)}{'☆'.repeat(3 - stars)}</span>
      <h3>{t.memory.done}</h3><p>{t.memory.result(moves, seconds, formatNumber(locale, score))}</p>
      <MiniRecord score={bestScore}/>
      <div className="mini-result-actions"><button onClick={begin}>{t.memory.again}</button><button onClick={onBack}>{t.arcade.backShort}</button></div>
    </div></div>}
  </section>;
}

'use client';

import {useEffect, useRef, useState} from 'react';
import MiniRecord from './MiniRecord';

const symbols = [
  {icon: '🎄', name: 'Sapin'}, {icon: '🎁', name: 'Cadeau'},
  {icon: '⭐', name: 'Étoile'}, {icon: '🔔', name: 'Cloche'},
  {icon: '🧣', name: 'Écharpe'}, {icon: '🍪', name: 'Biscuit'},
  {icon: '🦌', name: 'Renne'}, {icon: '❄️', name: 'Flocon'},
];
type Card = {id: number; symbol: typeof symbols[number]; matched: boolean};

function shuffled() {
  const cards: Card[] = [...symbols, ...symbols].map((symbol, id) => ({id, symbol, matched: false}));
  for (let index = cards.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [cards[index], cards[other]] = [cards[other], cards[index]];
  }
  return cards;
}

export default function MemoryGame({onBack, onReward, bestScore}: {onBack: () => void; onReward: (score: number) => void; bestScore?: number}) {
  const [cards, setCards] = useState(shuffled);
  const [open, setOpen] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [seconds, setSeconds] = useState(0);
  const [started, setStarted] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [score, setScore] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const startTime = useRef(0);
  const selection = useRef<number[]>([]);
  const pairs = cards.filter(card => card.matched).length / 2;
  const done = pairs === symbols.length;
  const stars = moves <= 12 ? 3 : moves <= 18 ? 2 : 1;

  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    if (!started || done) return;
    const interval = window.setInterval(() => setSeconds(Math.floor((performance.now() - startTime.current) / 1000)), 250);
    return () => window.clearInterval(interval);
  }, [started, done]);

  function choose(index: number) {
    if (selection.current.length === 2 || cards[index].matched || selection.current.includes(index)) return;
    if (!startTime.current) {
      startTime.current = performance.now();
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
        setFeedback('Paire trouvée.');
        if (pairs + 1 === symbols.length) {
          const elapsed = Math.floor((performance.now() - startTime.current) / 1000);
          setSeconds(elapsed);
          const result = Math.max(500, 3000 - (moves + 1) * 80 - elapsed * 5);
          setScore(result);
          onReward(result);
        }
      } else setFeedback('Essaie une autre paire.');
      selection.current = [];
      setOpen([]);
    }, pair ? 330 : 730);
  }

  function restart() {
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
  }

  return <section className="mini-game memory-game">
    <header className="mini-game-header">
      <button className="mini-back" onClick={onBack}>← Village</button>
      <div><p className="eyebrow">Mémoire · 16 cartes</p><h2 tabIndex={-1}>Mémoire des fêtes</h2></div>
      <button className="mini-restart" onClick={restart}>↻ Rejouer</button>
    </header>
    <div className="memory-layout">
      <div className="memory-copy">
        <span className="mini-kicker">Défi express</span>
        <h3>Retrouve les 8 paires</h3>
        <p>Retourne deux cartes à la fois et termine avec le moins de coups possible.</p>
        <div className="memory-stats">
          <span><small>Paires</small><strong>{pairs}/8</strong></span>
          <span><small>Coups</small><strong>{moves}</strong></span>
          <span><small>Temps</small><strong>{seconds}s</strong></span>
        </div>
        <MiniRecord score={bestScore}/>
      </div>
      <div className="memory-board" aria-label="Cartes de mémoire">
        {cards.map((card, index) => {
          const shown = card.matched || open.includes(index);
          return <button key={card.id} aria-label={shown ? card.symbol.name : 'Carte cachée'} aria-pressed={shown}
            aria-disabled={card.matched || open.length === 2} className={card.matched ? 'is-matched' : ''} onClick={() => choose(index)}>
            <span className="memory-back" aria-hidden="true">oye.</span>
            <span className="memory-face" aria-hidden="true">{card.symbol.icon}</span>
          </button>;
        })}
      </div>
    </div>
    <span className="sr-only" role="status">{feedback}</span>
    {done && <div className="mini-result"><div>
      <span aria-label={`${stars} étoiles`}>{'★'.repeat(stars)}{'☆'.repeat(3 - stars)}</span>
      <h3>Tout est retrouvé !</h3><p>{moves} coups en {seconds} secondes · {score.toLocaleString('fr-FR')} pts · +2 tickets Oye</p>
      <MiniRecord score={bestScore}/>
      <div className="mini-result-actions"><button onClick={restart}>Rejouer</button><button onClick={onBack}>Retour</button></div>
    </div></div>}
  </section>;
}

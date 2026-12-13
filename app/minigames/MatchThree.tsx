'use client';

import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {SIZE, hasMove, makeBoard, matches, settle, swap, type Cell} from './match-board';
import MiniRecord from './MiniRecord';

const MOVES = 20;
const GOAL = 2400;
const gems = [
  {icon: '✦', name: 'Étoile', color: '#f2c66d'},
  {icon: '◆', name: 'Cadeau', color: '#d95951'},
  {icon: '●', name: 'Boule', color: '#4f8d7e'},
  {icon: '❄', name: 'Flocon', color: '#9bc7df'},
  {icon: '▲', name: 'Sapin', color: '#397255'},
];

function adjacent(a: number, b: number) {
  return Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)) + Math.abs(a % SIZE - b % SIZE) === 1;
}

export default function MatchThree({onBack, onReward, bestScore}: {onBack: () => void; onReward: (score: number) => void; bestScore?: number}) {
  const [board, setBoard] = useState<Cell[]>(makeBoard);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(MOVES);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const timer = useRef<number | undefined>(undefined);
  const locked = useRef(false);
  const won = score >= GOAL;
  const finished = !busy && (moves <= 0 || won);
  const status = won ? 'Commande terminée !' : finished ? 'Plus de déplacements'
    : busy ? 'Cascade en cours' : message || (selected !== null ? 'Choisis une case voisine' : 'Aligne au moins 3 symboles');

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function pick(index: number) {
    if (locked.current || finished) return;
    setMessage('');
    if (selected === null || !adjacent(selected, index)) {
      setSelected(selected === index ? null : index);
      return;
    }
    const swapped = swap(board, selected, index);
    const hit = matches(swapped);
    if (!hit.size) {
      setSelected(index);
      setMessage('Ce mouvement ne crée aucun alignement.');
      return;
    }
    const resolution = settle(swapped);
    const total = score + resolution.points;
    const reshuffle = total < GOAL && moves > 1 && !hasMove(resolution.board);
    locked.current = true;
    setSelected(null);
    setMoves(value => value - 1);
    setBusy(true);
    setBoard(swapped.map((cell, i) => hit.has(i) ? {...cell, type: -1} : cell));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    timer.current = window.setTimeout(() => {
      setBoard(reshuffle ? makeBoard() : resolution.board);
      setScore(total);
      setBusy(false);
      locked.current = false;
      if (reshuffle) setMessage('Plateau mélangé. Tes coups et ton score sont conservés.');
      if (total >= GOAL) onReward(total);
    }, reducedMotion ? 0 : 240);
  }

  function restart() {
    window.clearTimeout(timer.current);
    locked.current = false;
    setBoard(makeBoard());
    setSelected(null);
    setMoves(MOVES);
    setScore(0);
    setBusy(false);
    setMessage('');
  }

  return <section className="mini-game match-game" aria-label="Éclats de Noël, jeu d’alignement">
    <header className="mini-game-header">
      <button className="mini-back" onClick={onBack}>← Arcade</button>
      <div><p className="eyebrow">Puzzle · Match 3</p><h2 tabIndex={-1}>Éclats de Noël</h2></div>
      <button className="mini-restart" onClick={restart}>↻ Rejouer</button>
    </header>
    <div className="match-layout">
      <aside className="match-brief">
        <span className="mini-kicker">Commande LBS</span>
        <h3>Prépare les décorations</h3>
        <p>Échange deux symboles voisins pour en aligner au moins trois. Les cascades multiplient les points.</p>
        <div className="match-stats">
          <div><span>Score · cible 2 400</span><strong>{score.toLocaleString('fr-FR')}</strong></div>
          <div><span>Coups</span><strong>{moves}</strong></div>
        </div>
        <div className="mini-progress"><i style={{width: Math.min(100, score / GOAL * 100) + '%'}}/></div>
        <MiniRecord score={bestScore}/>
      </aside>
      <div>
        <div className={'match-board ' + (busy ? 'is-busy' : '')} role="grid" aria-label="Grille de jeu" aria-busy={busy}>
          {board.map((cell, index) => {
            const gem = gems[cell.type];
            return <button key={index} role="gridcell" aria-label={gem?.name ?? 'Combinaison'} aria-selected={selected === index}
              disabled={finished} className={'match-cell ' + (!gem ? 'matched' : '')}
              style={{'--gem': gem?.color ?? '#fff'} as CSSProperties} onClick={() => pick(index)}>
              <span>{gem?.icon}</span>
            </button>;
          })}
        </div>
        <p className="match-status" aria-live="polite">{status}</p>
      </div>
    </div>
    {finished && <div className="mini-result"><div>
      <span>{won ? '✦' : '◇'}</span>
      <h3>{won ? 'Commande validée' : 'Plus de déplacements'}</h3>
      <p>{score.toLocaleString('fr-FR')} / 2 400 points{won ? ' · +3 tickets Oye' : ''}</p>
      <MiniRecord score={bestScore}/>
      <div className="mini-result-actions"><button onClick={restart}>Nouvelle partie</button><button onClick={onBack}>Retour</button></div>
    </div></div>}
  </section>;
}

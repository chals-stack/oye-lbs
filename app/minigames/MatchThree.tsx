'use client';

import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {SIZE, hasMove, makeBoard, matches, settle, swap, type Cell} from './match-board';
import MiniRecord from './MiniRecord';
import {useI18n} from '../i18n/provider';
import {formatNumber} from '../i18n/locale';
import {play} from '../audio';
import {recordStars} from './round';
import {armCountdown, type ShellPhase} from './countdown';

const MOVES = 20;
const GOAL = 2400;
const gems = [
  {icon: '✦', id: 'star', color: '#f2c66d'},
  {icon: '◆', id: 'gift', color: '#d95951'},
  {icon: '●', id: 'bauble', color: '#4f8d7e'},
  {icon: '❄', id: 'flake', color: '#9bc7df'},
  {icon: '▲', id: 'tree', color: '#397255'},
] as const;

function adjacent(a: number, b: number) {
  return Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)) + Math.abs(a % SIZE - b % SIZE) === 1;
}

export default function MatchThree({onBack, onReward, onResult, bestScore}: {onBack: () => void; onReward: (score: number) => void; onResult:(score:number)=>void; bestScore?: number}) {
  const {t, locale} = useI18n();
  const [board, setBoard] = useState<Cell[]>(makeBoard);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(MOVES);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [shell, setShell] = useState<ShellPhase>('intro');
  const [count, setCount] = useState(3);
  const timer = useRef<number | undefined>(undefined);
  const cancelCount = useRef<(() => void) | undefined>(undefined);
  const locked = useRef(false);
  const won = score >= GOAL;
  const finished = !busy && (moves <= 0 || won);
  const status = won ? t.match.done : finished ? t.match.noMoves
    : busy ? t.match.cascading : message || (selected !== null ? t.match.pickNeighbor : t.match.align);

  useEffect(() => () => { window.clearTimeout(timer.current); cancelCount.current?.(); }, []);

  function begin() {
    cancelCount.current?.();
    window.clearTimeout(timer.current);
    locked.current = false;
    setBoard(makeBoard());
    setSelected(null);
    setMoves(MOVES);
    setScore(0);
    setBusy(false);
    setMessage('');
    cancelCount.current = armCountdown(setCount, setShell, () => {});
  }

  function pick(index: number) {
    if (shell !== 'play' || locked.current || finished) return;
    setMessage('');
    if (selected === null || !adjacent(selected, index)) {
      setSelected(selected === index ? null : index);
      return;
    }
    const swapped = swap(board, selected, index);
    const hit = matches(swapped);
    if (!hit.size) {
      setSelected(index);
      setMessage(t.match.invalid);
      return;
    }
    play('tap');
    const resolution = settle(swapped);
    const total = score + resolution.points;
    const reshuffle = total < GOAL && moves > 1 && !hasMove(resolution.board);
    locked.current = true;
    setSelected(null);
    setMoves(value => value - 1);
    setBusy(true);
    setBoard(swapped.map((cell, i) => hit.has(i) ? {...cell, type: -1} : cell));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ending = total >= GOAL || moves <= 1;
    timer.current = window.setTimeout(() => {
      setBoard(reshuffle ? makeBoard() : resolution.board);
      setScore(total);
      setBusy(false);
      locked.current = false;
      if (reshuffle) setMessage(t.match.shuffled);
      if (ending) onResult(total);
      if (total >= GOAL) {play('win'); onReward(total);}
      if (ending) setShell('results');
    }, reducedMotion ? 0 : 240);
  }

  const stars = recordStars('match',score);
  return <section className="mini-game match-game" aria-label={t.match.label}>
    <header className="mini-game-header">
      <button className="mini-back" onClick={onBack}>{t.arcade.back}</button>
      <div><p className="eyebrow">{t.match.eyebrow}</p><h2 tabIndex={-1}>{t.games.match.title}</h2></div>
      <button className="mini-restart" onClick={begin}>{t.arcade.replay}</button>
    </header>
    <div className="match-layout">
      <aside className="match-brief">
        <span className="mini-kicker">{t.match.kicker}</span>
        <h3>{t.match.headline}</h3>
        <p>{t.match.help}</p>
        <div className="match-stats">
          <div><span>{t.match.score}</span><strong>{formatNumber(locale, score)}</strong></div>
          <div><span>{t.match.moves}</span><strong>{moves}</strong></div>
        </div>
        <div className="mini-progress"><i style={{width: Math.min(100, score / GOAL * 100) + '%'}}/></div>
        <MiniRecord score={bestScore}/>
      </aside>
      <div>
        {shell === 'intro' && <div className="round-card">
          <p className="eyebrow">{t.round.rules}</p>
          <p>{t.match.help}</p>
          <button className="primary-button" onClick={begin}>{t.round.play}</button>
        </div>}
        {shell === 'count' && <p className="round-count" role="status" aria-label={t.round.countdown}>{count}</p>}
        {shell === 'play' && <div className={'match-board ' + (busy ? 'is-busy' : '')} role="grid" aria-label={t.match.grid} aria-busy={busy}>
          {board.map((cell, index) => {
            const gem = gems[cell.type];
            return <button key={index} role="gridcell" aria-label={gem ? t.match.gems[gem.id] : t.match.combo} aria-selected={selected === index}
              disabled={finished} className={'match-cell ' + (!gem ? 'matched' : '')}
              style={{'--gem': gem?.color ?? '#fff'} as CSSProperties} onClick={() => pick(index)}>
              <span>{gem?.icon}</span>
            </button>;
          })}
        </div>}
        {shell === 'play' && <p className="match-status" aria-live="polite">{status}</p>}
      </div>
    </div>
    {shell === 'results' && <div className="mini-result" role="region" aria-label={t.round.results}><div>
      <p className="star-row" aria-label={t.round.stars(stars)}><b>{'★'.repeat(stars)}</b><span>{'☆'.repeat(3 - stars)}</span></p>
      <span>{won ? '✦' : '◇'}</span>
      <h3>{won ? t.match.validated : t.match.noMoves}</h3>
      <p>{t.match.result(formatNumber(locale, score), won)}</p>
      <MiniRecord score={bestScore}/>
      <div className="mini-result-actions"><button onClick={begin}>{t.match.again}</button><button onClick={onBack}>{t.arcade.backShort}</button></div>
    </div></div>}
  </section>;
}

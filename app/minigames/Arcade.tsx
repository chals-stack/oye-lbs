'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import './arcade-launch.css';
import {useI18n} from '../i18n/provider';
import {formatNumber} from '../i18n/locale';
import {play, setMusicDuck} from '../audio';
import {recordStars} from './round';

export type Game = 'hub' | 'match' | 'ride' | 'memory' | 'drop' | 'catch' | 'snowball';
type Activity = Exclude<Game, 'hub'>;

function GameLoading() {
  const {t} = useI18n();
  return <p role="status" className="p-6">{t.arcade.loading}</p>;
}
const MatchThree = dynamic(() => import('./MatchThree'), {ssr: false, loading: () => <GameLoading/>});
const MemoryGame = dynamic(() => import('./MemoryGame'), {ssr: false, loading: () => <GameLoading/>});
const LomeRide = dynamic(() => import('./LomeRide'), {ssr: false, loading: () => <GameLoading/>});
const GiftDrop = dynamic(() => import('./GiftDrop'), {ssr: false, loading: () => <GameLoading/>});
const PresentCatch = dynamic(() => import('./PresentCatch'), {ssr: false, loading: () => <GameLoading/>});
const Snowball = dynamic(() => import('./Snowball'), {ssr: false, loading: () => <GameLoading/>});

const gameViews = {match: MatchThree, ride: LomeRide, memory: MemoryGame, drop: GiftDrop, catch: PresentCatch, snowball: Snowball} as const;
const art: Record<Activity, ReactNode> = {
  match: <div className="game-card-art"><i>✦</i><i>◆</i><i>●</i><i>▲</i><i>❄</i></div>,
  ride: <div className="ride-card-art"><span>LOMÉ</span><div>🏍</div></div>,
  memory: <div className="memory-card-art"><i>🎄</i><i>?</i><i>⭐</i><i>?</i></div>,
  drop: <div className="drop-card-art"><span>🎁</span><i>⭐</i><b>LBS</b></div>,
  catch: <div className="drop-card-art"><span>🎁</span><i>✨</i><b>LBS</b></div>,
  snowball: <div className="game-card-art"><i>❄</i><i>❄</i><i>🔔</i></div>,
};
const passport = ['match', 'ride', 'memory', 'drop'] as const;
const order = [...passport, 'catch', 'snowball'] as const;

type ArcadeProps = {
  tickets: number;
  onReward: (amount: number, game: Game, score: number) => void;
  onRecord: (game: Game, score: number) => void;
  onClose: () => void;
  standalone?: boolean;
  initialGame?: Game;
  stamps?: Game[];
  bestScores?: Partial<Record<Game, number>>;
};

export default function Arcade({
  tickets, onReward, onRecord, onClose, standalone = false, initialGame = 'hub', stamps = [], bestScores = {},
}: ArcadeProps) {
  const {t, locale} = useI18n();
  const [game, setGame] = useState<Game>(initialGame);
  const [toast, setToast] = useState('');
  const overlay = useRef<HTMLDivElement>(null);
  const originGame = useRef<Activity | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const selected = game === 'hub' ? null : game;
  const GameView = selected ? gameViews[selected] : null;
  const earnedStars=order.reduce((total,id)=>total+recordStars(id,bestScores[id]??0),0);

  useEffect(() => {
    setMusicDuck(true);
    return () => { setMusicDuck(false); window.clearTimeout(toastTimer.current); };
  }, []);
  useEffect(() => {
    const surface = overlay.current;
    if (!surface) return;
    surface.scrollTop = 0;
    if (game === 'hub' && originGame.current) {
      surface.querySelector<HTMLButtonElement>(`[data-arcade-game="${originGame.current}"]`)?.focus();
    } else {
      const heading = surface.querySelector<HTMLElement>('h2');
      if (heading) heading.focus({preventScroll: true});
      else {
        const observer = new MutationObserver(() => {
          const loaded = surface.querySelector<HTMLElement>('h2');
          if (!loaded) return;
          loaded.focus({preventScroll: true});
          observer.disconnect();
        });
        observer.observe(surface, {childList: true, subtree: true});
        return () => observer.disconnect();
      }
    }
  }, [game]);

  function back() {
    window.clearTimeout(toastTimer.current);
    setToast('');
    if (!standalone && initialGame !== 'hub') {
      onClose();
      return;
    }
    if (standalone) {
      const url = new URL(window.location.href);
      if (url.searchParams.has('jeu')) {
        url.searchParams.delete('jeu');
        window.history.replaceState(window.history.state, '', url);
      }
    }
    setGame('hub');
  }

  function reward(activity: Activity, score: number) {
    const copy = t.games[activity];
    const previous = bestScores[activity];
    const notes = [t.arcade.ticketsEarned(copy.tickets)];
    if (!stamps.includes(activity)) notes.push(t.campus.stamp);
    if (previous === undefined || score > previous) notes.push(t.arcade.newRecord);
    onReward(copy.tickets, activity, score);
    play('win');
    setToast(notes.join(' · '));
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 3200);
  }

  return <div className="arcade-overlay" ref={overlay}>
    {selected && GameView ? <>
      <GameView onBack={back} onReward={score => reward(selected, score)} onResult={score=>onRecord(selected,score)} bestScore={bestScores[selected]}/>
      {toast && <div className="arcade-toast" role="status">{toast}</div>}
    </> : <section className={'arcade-hub ' + (standalone ? 'standalone' : '')}>
      <header className="arcade-header">
        <div><p className="eyebrow">{t.arcade.eyebrow}</p><h2 tabIndex={-1}>{t.arcade.title}</h2></div>
        <div className="arcade-actions">
          <span className="ticket-count">✦ {t.arcade.tickets(formatNumber(locale, tickets))}</span>
          <button onClick={onClose}>{standalone ? t.arcade.toCampus : t.arcade.close}</button>
        </div>
      </header>
      <section className="arcade-passport" aria-label={t.arcade.passportAria}>
        <h3>{passport.filter(id => stamps.includes(id)).length === 4 ? t.arcade.passportDone : t.arcade.passport(passport.filter(id => stamps.includes(id)).length)}</h3>
        {passport.filter(id => stamps.includes(id)).length < 4 && <p className="arcade-passport-help">{t.arcade.passportHelp}</p>}
        <ul>{passport.map(id =>
          <li key={id} data-earned={stamps.includes(id)}>{stamps.includes(id) ? '✓' : '○'} {t.arcade.places[id]}</li>
        )}</ul>
        <div className="arcade-medals"><span>{t.arcade.medals(earnedStars)}</span><i style={{width:`${earnedStars/18*100}%`}}/></div>
      </section>
      <Link href="/esport" className="arcade-arena-link">
        <span><strong>{t.arcade.arenaTitle}</strong><small>{t.arcade.arenaDetail}</small></span><span aria-hidden="true">↗</span>
      </Link>
      <div className="game-cards village-grid">
        {order.map(id => {
          const copy = t.games[id];
          const best = bestScores[id];
          return <button key={id} className={`game-card ${id}-card`} data-arcade-game={id} onClick={() => {
            originGame.current = id;
            setGame(id);
          }}>
            <div className="arcade-card-art" aria-hidden="true">{art[id]}</div>
            <div>
              <span>{copy.detail}</span><h3>{copy.title}</h3><p>{copy.goal}</p>
              <div className="arcade-card-progress">
                <span>{stamps.includes(id) ? t.arcade.stamp : t.arcade.reward(copy.tickets)}</span>
                {best !== undefined && <span>{t.arcade.record(formatNumber(locale, best))}</span>}
              </div>
              <span className="arcade-card-stars" aria-label={t.round.stars(recordStars(id,best??0))}>{'★'.repeat(recordStars(id,best??0))}{'☆'.repeat(3-recordStars(id,best??0))}</span>
              <strong>{copy.action} →</strong>
            </div>
          </button>;
        })}
      </div>
      <footer className="arcade-footer"><span>{t.arcade.footerControls}</span><span>{t.arcade.footerSave}</span></footer>
    </section>}
  </div>;
}

'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import {useEffect, useRef, useState, type ReactNode} from 'react';
import GiftDrop from './GiftDrop';
import LomeRide from './LomeRide';
import './arcade-launch.css';

export type Game = 'hub' | 'match' | 'ride' | 'memory' | 'drop';
type Activity = Exclude<Game, 'hub'>;

const gameLoading = () => <p role="status" className="p-6">Chargement du jeu…</p>;
const MatchThree = dynamic(() => import('./MatchThree'), {ssr: false, loading: gameLoading});
const MemoryGame = dynamic(() => import('./MemoryGame'), {ssr: false, loading: gameLoading});

const games = [
  {id: 'match', title: 'Éclats de Noël', detail: 'Puzzle · 20 coups', goal: 'Atteins 2 400 points en alignant les décorations.', action: 'Lancer le puzzle', tickets: 3, GameView: MatchThree},
  {id: 'ride', title: 'Lomé Ride', detail: 'Course · 35 secondes', goal: 'Franchis l’arrivée avec au moins une vie.', action: 'Démarrer la course', tickets: 4, GameView: LomeRide},
  {id: 'memory', title: 'Mémoire des fêtes', detail: 'Mémoire · 8 paires', goal: 'Retrouve les huit paires en le moins de coups possible.', action: 'Retourner les cartes', tickets: 2, GameView: MemoryGame},
  {id: 'drop', title: 'Pluie de cadeaux', detail: 'Adresse · 30 secondes', goal: 'Attrape les cadeaux pour atteindre 12 points.', action: 'Lancer la collecte', tickets: 3, GameView: GiftDrop},
] as const;
const art: Record<Activity, ReactNode> = {
  match: <div className="game-card-art"><i>✦</i><i>◆</i><i>●</i><i>▲</i><i>❄</i></div>,
  ride: <div className="ride-card-art"><span>LOMÉ</span><div>🏍</div></div>,
  memory: <div className="memory-card-art"><i>🎄</i><i>?</i><i>⭐</i><i>?</i></div>,
  drop: <div className="drop-card-art"><span>🎁</span><i>⭐</i><b>LBS</b></div>,
};
const points = new Intl.NumberFormat('fr-FR');
const passport = [['ride', 'Parvis'], ['memory', 'Bibliothèque'], ['drop', 'Préau'], ['match', 'Grande salle']] as const;

type ArcadeProps = {
  tickets: number;
  onReward: (amount: number, game: Game, score: number) => void;
  onClose: () => void;
  standalone?: boolean;
  initialGame?: Game;
  stamps?: Game[];
  bestScores?: Partial<Record<Game, number>>;
};

export default function Arcade({
  tickets, onReward, onClose, standalone = false, initialGame = 'hub', stamps = [], bestScores = {},
}: ArcadeProps) {
  const [game, setGame] = useState<Game>(initialGame);
  const [toast, setToast] = useState('');
  const overlay = useRef<HTMLDivElement>(null);
  const originGame = useRef<Activity | null>(null);
  const toastTimer = useRef<number | undefined>(undefined);
  const selected = games.find(activity => activity.id === game);

  useEffect(() => () => window.clearTimeout(toastTimer.current), []);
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

  function reward(activity: typeof games[number], score: number) {
    const previous = bestScores[activity.id];
    const notes = [`+${activity.tickets} tickets`];
    if (!stamps.includes(activity.id)) notes.push('Tampon obtenu');
    if (previous === undefined || score > previous) notes.push('Nouveau record');
    onReward(activity.tickets, activity.id, score);
    setToast(notes.join(' · '));
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(''), 3200);
  }

  return <div className="arcade-overlay" ref={overlay}>
    {selected ? <>
      <selected.GameView onBack={back} onReward={score => reward(selected, score)} bestScore={bestScores[selected.id]}/>
      {toast && <div className="arcade-toast" role="status">{toast}</div>}
    </> : <section className={'arcade-hub ' + (standalone ? 'standalone' : '')}>
      <header className="arcade-header">
        <div><p className="eyebrow">oye · Noël à LBS</p><h2 tabIndex={-1}>À toi de jouer.</h2></div>
        <div className="arcade-actions">
          <span className="ticket-count">✦ {points.format(tickets)} tickets</span>
          <button onClick={onClose}>{standalone ? 'Campus 3D →' : 'Fermer ×'}</button>
        </div>
      </header>
      <section className="arcade-passport" aria-label="Carnet des défis">
        <h3>{stamps.length === 4 ? 'Carnet complété' : `Carnet des défis · ${stamps.length}/4`}</h3>
        {stamps.length < 4 && <p className="arcade-passport-help">Réussis les quatre activités pour compléter le carnet.</p>}
        <ul>{passport.map(([id, label]) =>
          <li key={id} data-earned={stamps.includes(id)}>{stamps.includes(id) ? '✓' : '○'} {label}</li>
        )}</ul>
      </section>
      <Link href="/esport" className="arcade-arena-link">
        <span><strong>Oye Arena</strong><small>Sprint chronométré et défis entre amis</small></span><span aria-hidden="true">↗</span>
      </Link>
      <div className="game-cards village-grid">
        {games.map(activity => {
          const best = bestScores[activity.id];
          return <button key={activity.id} className={`game-card ${activity.id}-card`} data-arcade-game={activity.id} onClick={() => {
            originGame.current = activity.id;
            setGame(activity.id);
          }}>
            <div className="arcade-card-art" aria-hidden="true">{art[activity.id]}</div>
            <div>
              <span>{activity.detail}</span><h3>{activity.title}</h3><p>{activity.goal}</p>
              <div className="arcade-card-progress">
                <span>{stamps.includes(activity.id) ? '✓ Tampon obtenu' : `+${activity.tickets} tickets si tu réussis`}</span>
                {best !== undefined && <span>Record · {points.format(best)} pts</span>}
              </div>
              <strong>{activity.action} →</strong>
            </div>
          </button>;
        })}
      </div>
      <footer className="arcade-footer"><span>Clavier, souris et tactile</span><span>Progression enregistrée sur cet appareil</span></footer>
    </section>}
  </div>;
}

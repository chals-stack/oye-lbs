'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import type {Game} from './minigames/Arcade';

type Scores = Partial<Record<Game, number>>;
type Progress = {tickets: number; stamps: Game[]; bestScores: Scores};
const KEY = 'oye.arcade-progress';
const activities: readonly Game[] = ['ride', 'memory', 'drop', 'match', 'catch', 'snowball'];
const emptyProgress: Progress = {tickets: 0, stamps: [], bestScores: {}};

function normalized(tickets: unknown, stamps: unknown, scores?: unknown): Progress {
  const count = typeof tickets === 'string' ? Number(tickets) : tickets;
  const bestScores: Scores = {};
  if (scores && typeof scores === 'object') {
    for (const game of activities) {
      const score: unknown = (scores as Record<string, unknown>)[game];
      if (typeof score === 'number' && Number.isSafeInteger(score) && score > 0) bestScores[game] = score;
    }
  }
  return {
    tickets: typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : 0,
    stamps: Array.isArray(stamps) ? activities.filter(game => stamps.includes(game)) : [],
    bestScores,
  };
}

function loadProgress() {
  const saved = localStorage.getItem(KEY);
  if (saved !== null) {
    try {
      const progress = JSON.parse(saved);
      if (progress && typeof progress === 'object' && (progress.version === undefined || progress.version === 1)) {
        return normalized(progress.tickets, progress.stamps, progress.bestScores);
      }
    } catch {/* Recover the previous format if the consolidated save is corrupt. */}
  }
  let stamps: unknown = [];
  try {
    stamps = JSON.parse(localStorage.getItem('oye.stamps') ?? '[]');
  } catch {/* The ticket balance can still be recovered independently. */}
  return normalized(localStorage.getItem('oye.tickets'), stamps);
}

export function useArcadeProgress() {
  const [progress, setProgress] = useState(emptyProgress);
  const current = useRef(emptyProgress);
  const storageFailed = useRef(false);

  useEffect(() => {
    function load() {
      if (storageFailed.current) return;
      try {
        current.current = loadProgress();
        setProgress(current.current);
      } catch {/* Keep the in-memory progress if storage is unavailable. */}
    }
    function sync(event: StorageEvent) {
      if (event.key === KEY || event.key === null) load();
    }
    load();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const recordScore = useCallback((game: Game, score: number) => {
    if (!activities.includes(game) || !Number.isSafeInteger(score) || score <= 0) return;
    let previous = current.current;
    if (!storageFailed.current) {
      try { previous = loadProgress(); } catch {/* Keep the in-memory record. */}
    }
    if (score <= (previous.bestScores[game] ?? 0)) return;
    const next = {...previous, bestScores: {...previous.bestScores, [game]: score}};
    current.current = next;
    try { localStorage.setItem(KEY, JSON.stringify({version: 1, ...next})); storageFailed.current = false; }
    catch { storageFailed.current = true; }
    setProgress(next);
  }, []);

  const rewardTickets = useCallback((amount: number, game: Game, score?: number) => {
    if (!Number.isSafeInteger(amount) || amount <= 0 || !activities.includes(game)) return;
    let previous = current.current;
    if (!storageFailed.current) {
      try {
        previous = loadProgress();
      } catch {/* Use the current balance if storage is unavailable. */}
    }
    const bestScores = typeof score === 'number' && Number.isSafeInteger(score) && score > (previous.bestScores[game] ?? 0)
      ? {...previous.bestScores, [game]: score} : previous.bestScores;
    const next = {
      tickets: Math.min(Number.MAX_SAFE_INTEGER, previous.tickets + amount),
      stamps: previous.stamps.includes(game) ? previous.stamps : [...previous.stamps, game],
      bestScores,
    };
    current.current = next;
    try {
      localStorage.setItem(KEY, JSON.stringify({version: 1, ...next}));
      storageFailed.current = false;
    } catch {
      storageFailed.current = true;
    }
    setProgress(next);
  }, []);

  const spendTickets = useCallback((amount: number) => {
    if (!Number.isSafeInteger(amount) || amount <= 0) return false;
    let previous = current.current;
    if (!storageFailed.current) {
      try { previous = loadProgress(); } catch { /* Use the current balance if storage is unavailable. */ }
    }
    if (previous.tickets < amount) return false;
    const next = {...previous, tickets: previous.tickets - amount};
    current.current = next;
    try {
      localStorage.setItem(KEY, JSON.stringify({version: 1, ...next}));
      storageFailed.current = false;
    } catch { storageFailed.current = true; }
    setProgress(next);
    return true;
  }, []);

  return {...progress, rewardTickets, spendTickets, recordScore};
}

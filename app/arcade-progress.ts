'use client';

import {useEffect, useState} from 'react';
import type {Game} from './minigames/Arcade';

type Progress = {tickets: number; stamps: Game[]};
const KEY = 'oye.arcade-progress';
const activities: readonly Game[] = ['ride', 'memory', 'drop', 'match'];
const emptyProgress: Progress = {tickets: 0, stamps: []};

function normalized(tickets: unknown, stamps: unknown): Progress {
  const count = typeof tickets === 'string' ? Number(tickets) : tickets;
  return {
    tickets: typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : 0,
    stamps: Array.isArray(stamps) ? activities.filter(game => stamps.includes(game)) : [],
  };
}

function loadProgress() {
  const saved = localStorage.getItem(KEY);
  if (saved !== null) {
    try {
      const progress = JSON.parse(saved);
      if (progress && typeof progress === 'object') {
        return normalized(progress.tickets, progress.stamps);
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

  useEffect(() => {
    function load() {
      try {
        setProgress(loadProgress());
      } catch {/* Keep the in-memory progress if storage is unavailable. */}
    }
    function sync(event: StorageEvent) {
      if (event.key === KEY || event.key === null) load();
    }
    load();
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  function rewardTickets(amount: number, game: Game) {
    if (!Number.isSafeInteger(amount) || amount <= 0 || !activities.includes(game)) return;
    function reward(previous: Progress): Progress {
      return {
        tickets: Math.min(Number.MAX_SAFE_INTEGER, previous.tickets + amount),
        stamps: previous.stamps.includes(game) ? previous.stamps : [...previous.stamps, game],
      };
    }
    try {
      const next = reward(loadProgress());
      localStorage.setItem(KEY, JSON.stringify(next));
      setProgress(next);
    } catch {
      setProgress(reward);
    }
  }

  return {...progress, rewardTickets};
}

'use client';

import {useCallback, useSyncExternalStore} from 'react';
import type {Accessory} from './character';

export const COATS = [
  {id: 'red', value: '#ce4b48', cost: 0},
  {id: 'pine', value: '#3d8074', cost: 0},
  {id: 'glacier', value: '#537ba4', cost: 0},
  {id: 'gold', value: '#c9a227', cost: 4},
  {id: 'night', value: '#24315c', cost: 4},
  {id: 'berry', value: '#8d3d6b', cost: 3},
] as const;

export const ACCESSORIES = [
  {id: 'none' as Accessory, cost: 0},
  {id: 'glasses' as Accessory, cost: 3},
  {id: 'bow' as Accessory, cost: 2},
  {id: 'star' as Accessory, cost: 5},
  {id: 'beard' as Accessory, cost: 4},
] as const;

const KEY = 'oye.wardrobe.v1';
const listeners = new Set<() => void>();
let snapshot: string[] = [];
let snapshotKey = '';

function readOwned() {
  let raw = '[]';
  try { raw = localStorage.getItem(KEY) ?? '[]'; } catch { return snapshot; }
  if (raw === snapshotKey) return snapshot;
  let owned: string[] = [];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) owned = parsed.filter((id): id is string => typeof id === 'string');
  } catch { /* Keep the previous wardrobe if storage is unreadable. */ }
  snapshotKey = raw;
  snapshot = owned;
  return snapshot;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => { if (event.key === KEY || event.key === null) listener(); };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useWardrobe() {
  const owned = useSyncExternalStore(subscribe, readOwned, () => []);
  const own = useCallback((id: string) => {
    const next = owned.includes(id) ? owned : [...owned, id];
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { return; }
    snapshotKey = '';
    listeners.forEach(listener => listener());
  }, [owned]);
  return {owned, own, unlocked: (id: string, cost: number) => cost === 0 || owned.includes(id)};
}

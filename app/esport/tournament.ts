import {cleanName, compareResults, pilotKey, readResult, type Result} from './results';

export const TOURNAMENT_KEY = 'oye.arena.tournaments-v1';
export const MAX_TOURNAMENTS = 8;
export const MAX_PILOTS = 50;
export const ATTEMPTS = 2;
export type Tournament = {
  id: string;
  name: string;
  closed: boolean;
  pilots: {name: string; attempts: number; best: Result | null}[];
};

export function eventName(name: string) {
  return name.normalize('NFC').trim().replace(/\s+/g, ' ').slice(0, 40);
}

export function readTournaments(raw: string | null): Tournament[] {
  const saved: unknown = JSON.parse(raw ?? '[]');
  if (!Array.isArray(saved)) return [];
  return saved.slice(0, MAX_TOURNAMENTS).flatMap(item => {
    if (!item || typeof item.id !== 'string' || typeof item.name !== 'string'
      || !eventName(item.name) || !Array.isArray(item.pilots)) return [];
    const pilots: Tournament['pilots'] = [];
    for (const pilot of item.pilots.slice(0, MAX_PILOTS)) {
      if (!pilot || typeof pilot.name !== 'string' || !Number.isInteger(pilot.attempts) || pilot.attempts < 1) continue;
      const name = cleanName(pilot.name);
      if (pilots.some(entry => pilotKey(entry.name) === pilotKey(name))) continue;
      const best = readResult(pilot.best, false);
      pilots.push({name, attempts: Math.min(ATTEMPTS, pilot.attempts), best: best && {...best, name}});
    }
    return [{id: item.id, name: eventName(item.name), closed: item.closed === true, pilots}];
  });
}

export function reserveAttempt(tournament: Tournament, name: string): Tournament | null {
  if (tournament.closed || !name.trim()) return null;
  const key = pilotKey(name);
  const current = tournament.pilots.find(pilot => pilotKey(pilot.name) === key);
  if (current ? current.attempts >= ATTEMPTS : tournament.pilots.length >= MAX_PILOTS) return null;
  const pilots = current
    ? tournament.pilots.map(pilot => pilot === current ? {...pilot, attempts: pilot.attempts + 1} : pilot)
    : [...tournament.pilots, {name: cleanName(name), attempts: 1, best: null}];
  return {...tournament, pilots};
}

export function recordAttempt(tournament: Tournament, result: Result): Tournament {
  if (tournament.closed) return tournament;
  const pilots = tournament.pilots.map(pilot => {
    if (pilotKey(pilot.name) !== pilotKey(result.name)) return pilot;
    if (pilot.best && compareResults(pilot.best, result) <= 0) return pilot;
    return {...pilot, best: {...result, name: pilot.name}};
  });
  return {...tournament, pilots};
}

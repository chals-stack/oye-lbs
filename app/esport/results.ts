import {replay} from './sprint';

export type Result = {name: string; code: string; ticks: number; hits: number; shared: boolean};
export const cleanName = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ').slice(0, 20) || 'Pilote';
export const pilotKey = (name: string) => cleanName(name).toLocaleLowerCase('fr');

export function readResult(value: unknown, shared: boolean): Result | null {
  if (!value || typeof value !== 'object' || !('name' in value) || !('code' in value)
    || typeof value.name !== 'string' || typeof value.code !== 'string') return null;
  const data = replay(value.code);
  if (!data) return null;
  return {name: cleanName(value.name), code: value.code, ticks: data.ticks, hits: data.hits, shared};
}

export function compareResults(a: Result, b: Result) {
  return a.ticks - b.ticks || a.hits - b.hits;
}

export function resultRanks(results: Result[]) {
  let rank = 0;
  return results.map((result, index) => {
    if (!index || compareResults(result, results[index - 1])) rank = index + 1;
    return rank;
  });
}

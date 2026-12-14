export const GAMES = ['match', 'ride', 'memory', 'drop', 'catch', 'snowball'] as const;
export type GameId = typeof GAMES[number];
export const SCORE_LIMITS: Record<GameId, {min: number; max: number}> = {
  match: {min: 1, max: 20000},
  ride: {min: 1, max: 30000},
  memory: {min: 1, max: 3000},
  drop: {min: 1, max: 80},
  catch: {min: 1, max: 80},
  snowball: {min: 1, max: 40},
};
export const TICKET_REWARDS: Record<GameId, {goal: number; tickets: number}> = {
  match: {goal: 2400, tickets: 3},
  ride: {goal: 1800, tickets: 4},
  memory: {goal: 500, tickets: 2},
  drop: {goal: 12, tickets: 3},
  catch: {goal: 8, tickets: 3},
  snowball: {goal: 6, tickets: 3},
};
export const MAX_PLAYERS = 8;
export const MAX_SPEED = 12;

export type Appearance = {
  color: string;
  skin: string;
  hair: string;
  accessory: string;
  hairColor: string;
  bottom: string;
  hat: string;
};
export type EmoteName = 'wave' | 'dance';

export type Peer = {
  id: string;
  name: string;
  x: number;
  z: number;
  rot: number;
  appearance: Appearance;
  emote: EmoteName | null;
};

export type ClientMsg =
  | {type: 'hello'; room: string; name: string; appearance: Appearance}
  | {type: 'move'; x: number; z: number; rot: number}
  | {type: 'chat'; text: string}
  | {type: 'emote'; emote: EmoteName}
  | {type: 'score'; game: GameId; score: number};

export type ServerMsg =
  | {type: 'welcome'; selfId: string; code: string; peers: Peer[]}
  | {type: 'peers'; peers: Peer[]}
  | {type: 'chat'; id: string; name: string; text: string; at: number}
  | {type: 'score'; id: string; name: string; game: GameId; score: number}
  | {type: 'reject'; reason: string};

const hex = /^#[0-9a-fA-F]{6}$/;
const hairs = new Set(['afro', 'braids', 'twists', 'short']);
const accessories = new Set(['none', 'glasses', 'bow', 'star', 'beard']);
const hats = new Set(['santa', 'beanie', 'beret', 'none']);

export function cleanName(value: unknown) {
  if (typeof value !== 'string') return '';
  const name = value.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 20);
  return name;
}

export function cleanRoom(value: unknown) {
  if (typeof value !== 'string') return '';
  const room = value.trim().toUpperCase();
  return /^[A-Z2-9]{4}$/.test(room) ? room : '';
}

export function cleanAppearance(value: unknown): Appearance | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  if (typeof item.color !== 'string' || !hex.test(item.color)) return null;
  if (typeof item.skin !== 'string' || !hex.test(item.skin)) return null;
  if (typeof item.hair !== 'string' || !hairs.has(item.hair)) return null;
  if (typeof item.accessory !== 'string' || !accessories.has(item.accessory)) return null;
  const hairColor = typeof item.hairColor === 'string' && hex.test(item.hairColor) ? item.hairColor : '#241815';
  const bottom = typeof item.bottom === 'string' && hex.test(item.bottom) ? item.bottom : '#243044';
  const hat = typeof item.hat === 'string' && hats.has(item.hat) ? item.hat : 'santa';
  return {color: item.color, skin: item.skin, hair: item.hair, accessory: item.accessory, hairColor, bottom, hat};
}

export function parseClientMsg(raw: unknown): ClientMsg | null {
  if (!raw || typeof raw !== 'object') return null;
  const msg = raw as Record<string, unknown>;
  if (msg.type === 'hello') {
    const room = cleanRoom(msg.room);
    const name = cleanName(msg.name);
    const appearance = cleanAppearance(msg.appearance);
    if (!room || !name || !appearance) return null;
    return {type: 'hello', room, name, appearance};
  }
  if (msg.type === 'move') {
    if (typeof msg.x !== 'number' || typeof msg.z !== 'number' || typeof msg.rot !== 'number') return null;
    if (![msg.x, msg.z, msg.rot].every(Number.isFinite)) return null;
    return {type: 'move', x: msg.x, z: msg.z, rot: msg.rot};
  }
  if (msg.type === 'chat') {
    const text = typeof msg.text === 'string' ? msg.text.replace(/[\u0000-\u001f]/g, '').trim().slice(0, 200) : '';
    if (!text) return null;
    return {type: 'chat', text};
  }
  if (msg.type === 'emote' && (msg.emote === 'wave' || msg.emote === 'dance')) return {type: 'emote', emote: msg.emote};
  if (msg.type === 'score' && typeof msg.game === 'string' && (GAMES as readonly string[]).includes(msg.game) && typeof msg.score === 'number' && Number.isFinite(msg.score)) {
    return {type: 'score', game: msg.game as GameId, score: Math.round(msg.score)};
  }
  return null;
}

export function newRoomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(bytes, byte => alphabet[byte % alphabet.length]).join('');
}

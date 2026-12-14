import {
  MAX_PLAYERS, MAX_SPEED, SCORE_LIMITS,
  type ClientMsg, type Peer, type ServerMsg,
} from './protocol.ts';

export type Member = Peer & {lastMove: number; chats: number[]; scores: Record<string, number>};

export class Room {
  readonly members = new Map<string, Member>();
  readonly code: string;
  constructor(code: string) { this.code = code; }

  join(id: string, name: string, appearance: Peer['appearance'], now = Date.now()): {ok: true; peers: Peer[]} | {ok: false; reason: string} {
    if (this.members.has(id)) return {ok: false, reason: 'already-joined'};
    if (this.members.size >= MAX_PLAYERS) return {ok: false, reason: 'room-full'};
    this.members.set(id, {
      id, name, appearance, x: 0, z: 6, rot: Math.PI, emote: null, lastMove: now, chats: [], scores: {},
    });
    return {ok: true, peers: this.peers()};
  }

  leave(id: string) {
    this.members.delete(id);
  }

  peers(): Peer[] {
    return [...this.members.values()].map(({id, name, x, z, rot, appearance, emote}) => ({id, name, x, z, rot, appearance, emote}));
  }

  handle(id: string, msg: ClientMsg, now = Date.now()): {broadcast: ServerMsg | null; peers: boolean; reject?: string} {
    const member = this.members.get(id);
    if (!member) return {broadcast: null, peers: false, reject: 'not-joined'};
    if (msg.type === 'hello') return {broadcast: null, peers: false, reject: 'already-joined'};
    if (msg.type === 'move') {
      if (now - member.lastMove < 40) return {broadcast: null, peers: false, reject: 'rate'};
      const dt = Math.max(0.05, Math.min(1, (now - member.lastMove) / 1000));
      const distance = Math.hypot(msg.x - member.x, msg.z - member.z);
      if (Math.abs(msg.x) > 22 || Math.abs(msg.z) > 16) return {broadcast: null, peers: false, reject: 'bounds'};
      if (distance > MAX_SPEED * dt + 0.4) return {broadcast: null, peers: false, reject: 'speed'};
      member.x = msg.x;
      member.z = msg.z;
      member.rot = msg.rot;
      member.lastMove = now;
      member.emote = null;
      return {broadcast: null, peers: true};
    }
    if (msg.type === 'chat') {
      member.chats = member.chats.filter(at => now - at < 10000);
      if (member.chats.length >= 5) return {broadcast: null, peers: false, reject: 'rate'};
      member.chats.push(now);
      return {broadcast: {type: 'chat', id, name: member.name, text: msg.text, at: now}, peers: false};
    }
    if (msg.type === 'emote') {
      member.emote = msg.emote;
      return {broadcast: null, peers: true};
    }
    const limits = SCORE_LIMITS[msg.game];
    if (!Number.isInteger(msg.score) || msg.score < limits.min || msg.score > limits.max) {
      return {broadcast: null, peers: false, reject: 'score'};
    }
    const previous = member.scores[msg.game] ?? 0;
    if (previous && now - previous < 15000) return {broadcast: null, peers: false, reject: 'rate'};
    member.scores[msg.game] = now;
    return {broadcast: {type: 'score', id, name: member.name, game: msg.game, score: msg.score}, peers: false};
  }
}

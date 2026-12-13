import {parseClientMsg, type Appearance} from './protocol.ts';
import {Room} from './room.ts';

// PartyKit / Cloudflare Durable Object shape. `npx partykit deploy` loads this
// file as the room. One Party room id is one Oye room code.
type PartyConn = {id: string; send: (data: string) => void};
type Party = {id: string; broadcast: (data: string, without?: string[]) => void};

export default class OyeParty {
  private readonly room: Room;
  private readonly names = new Map<string, {name: string; appearance: Appearance}>();
  constructor(private readonly party: Party) {
    this.room = new Room(party.id.toUpperCase());
  }

  onMessage(raw: string, conn: PartyConn) {
    if (raw.length > 4000) return;
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { return; }
    const msg = parseClientMsg(parsed);
    if (!msg) {
      conn.send(JSON.stringify({type: 'reject', reason: 'invalid'}));
      return;
    }
    if (msg.type === 'hello') {
      const result = this.room.join(conn.id, msg.name, msg.appearance);
      if (!result.ok) {
        conn.send(JSON.stringify({type: 'reject', reason: result.reason}));
        return;
      }
      this.names.set(conn.id, {name: msg.name, appearance: msg.appearance});
      conn.send(JSON.stringify({type: 'welcome', selfId: conn.id, code: this.room.code, peers: result.peers}));
      this.party.broadcast(JSON.stringify({type: 'peers', peers: this.room.peers()}), [conn.id]);
      return;
    }
    const outcome = this.room.handle(conn.id, msg);
    if (outcome.reject && outcome.reject !== 'rate') conn.send(JSON.stringify({type: 'reject', reason: outcome.reject}));
    if (outcome.broadcast) this.party.broadcast(JSON.stringify(outcome.broadcast));
    if (outcome.peers) this.party.broadcast(JSON.stringify({type: 'peers', peers: this.room.peers()}));
  }

  onClose(conn: PartyConn) {
    this.room.leave(conn.id);
    this.names.delete(conn.id);
    this.party.broadcast(JSON.stringify({type: 'peers', peers: this.room.peers()}));
  }
}

import {routePartykitRequest, Server, type Connection} from 'partyserver';
import {parseClientMsg} from './protocol.ts';
import {Room} from './room.ts';

type Env = {Main: unknown};

function messageText(message: string | ArrayBuffer | ArrayBufferView) {
  if (typeof message === 'string') return message;
  const bytes = message instanceof ArrayBuffer ? new Uint8Array(message) : new Uint8Array(message.buffer, message.byteOffset, message.byteLength);
  return new TextDecoder().decode(bytes);
}

/** One Durable Object per room code. Validation stays in {@link Room}. */
export class OyeRoom extends Server {
  // Keep the in-memory room alive while players are connected. SQLite is the
  // storage backend (free plan); positions and scores are not written to it.
  static options = {hibernate: false};
  #room: Room | undefined;

  private state() {
    if (!this.#room) this.#room = new Room(this.name.toUpperCase());
    return this.#room;
  }

  onMessage(connection: Connection, message: string | ArrayBuffer | ArrayBufferView) {
    const raw = messageText(message);
    if (raw.length > 4000) {
      connection.close(1009, 'too-large');
      return;
    }
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { return; }
    const msg = parseClientMsg(parsed);
    if (!msg) {
      connection.send(JSON.stringify({type: 'reject', reason: 'invalid'}));
      return;
    }
    const room = this.state();
    if (msg.type === 'hello') {
      if (msg.room !== room.code) {
        connection.send(JSON.stringify({type: 'reject', reason: 'room'}));
        return;
      }
      const result = room.join(connection.id, msg.name, msg.appearance);
      if (!result.ok) {
        connection.send(JSON.stringify({type: 'reject', reason: result.reason}));
        return;
      }
      connection.send(JSON.stringify({type: 'welcome', selfId: connection.id, code: room.code, peers: result.peers}));
      this.broadcast(JSON.stringify({type: 'peers', peers: room.peers()}), [connection.id]);
      return;
    }
    const outcome = room.handle(connection.id, msg);
    if (outcome.reject && outcome.reject !== 'rate') connection.send(JSON.stringify({type: 'reject', reason: outcome.reject}));
    if (outcome.broadcast) this.broadcast(JSON.stringify(outcome.broadcast));
    if (outcome.peers) this.broadcast(JSON.stringify({type: 'peers', peers: room.peers()}));
  }

  onClose(connection: Connection) {
    const room = this.#room;
    if (!room) return;
    room.leave(connection.id);
    this.broadcast(JSON.stringify({type: 'peers', peers: room.peers()}));
  }
}

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    // `never` keeps the Worker entry out of the DOM `cloudflare:workers` types,
    // which would otherwise replace `fetch` types for the Next.js app.
    return await routePartykitRequest(request, env as never) || new Response('Not found', {status: 404});
  },
};

export default worker;

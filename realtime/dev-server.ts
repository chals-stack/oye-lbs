import {WebSocketServer, type WebSocket} from 'ws';
import {parseClientMsg} from './protocol.ts';
import {Room} from './room.ts';

const port = Number(process.env.REALTIME_PORT ?? 8787);
const rooms = new Map<string, Room>();
const sockets = new Map<WebSocket, {id: string; room: Room}>();

function send(socket: WebSocket, message: unknown) {
  if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
}

function broadcast(room: Room, message: unknown, except?: WebSocket) {
  for (const [socket, session] of sockets) {
    if (session.room === room && socket !== except) send(socket, message);
  }
}

const server = new WebSocketServer({port, host: '127.0.0.1'});
server.on('connection', socket => {
  let joined = false;
  socket.on('message', raw => {
    const text = typeof raw === 'string' ? raw : raw.toString();
    if (text.length > 4000) {
      socket.close(1009, 'too-large');
      return;
    }
    let parsed: unknown;
    try { parsed = JSON.parse(text); } catch { return; }
    const msg = parseClientMsg(parsed);
    if (!msg) {
      send(socket, {type: 'reject', reason: 'invalid'});
      return;
    }
    if (!joined) {
      if (msg.type !== 'hello') {
        send(socket, {type: 'reject', reason: 'hello-required'});
        return;
      }
      let room = rooms.get(msg.room);
      if (!room) {
        if (rooms.size > 200) {
          send(socket, {type: 'reject', reason: 'busy'});
          return;
        }
        room = new Room(msg.room);
        rooms.set(msg.room, room);
      }
      const id = crypto.randomUUID();
      const result = room.join(id, msg.name, msg.appearance);
      if (!result.ok) {
        send(socket, {type: 'reject', reason: result.reason});
        return;
      }
      joined = true;
      sockets.set(socket, {id, room});
      send(socket, {type: 'welcome', selfId: id, code: room.code, peers: result.peers});
      broadcast(room, {type: 'peers', peers: room.peers()}, socket);
      return;
    }
    const session = sockets.get(socket);
    if (!session) return;
    const outcome = session.room.handle(session.id, msg);
    if (outcome.reject && outcome.reject !== 'rate') send(socket, {type: 'reject', reason: outcome.reject});
    if (outcome.broadcast) broadcast(session.room, outcome.broadcast);
    if (outcome.peers) broadcast(session.room, {type: 'peers', peers: session.room.peers()});
  });
  socket.on('close', () => {
    const session = sockets.get(socket);
    if (!session) return;
    session.room.leave(session.id);
    sockets.delete(socket);
    if (session.room.members.size === 0) rooms.delete(session.room.code);
    else broadcast(session.room, {type: 'peers', peers: session.room.peers()});
  });
});

server.on('listening', () => {
  console.log(`oye realtime listening on ws://127.0.0.1:${port}`);
});

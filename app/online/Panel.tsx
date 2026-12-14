'use client';

import {useEffect, useRef, useState} from 'react';
import type {Accessory, HairStyle, HatStyle} from '../character';
import type {Preferences} from '../game';
import type {RemotePeer} from '../game';
import {useI18n} from '../i18n/provider';
import {bindOnline} from './bridge';
import {realtimeSocketUrl} from './socket-url';

type WirePeer = {id: string; name: string; x: number; z: number; rot: number; appearance: {color: string; skin: string; hair: string; accessory: string; hairColor?: string; bottom?: string; hat?: string}; emote: 'wave' | 'dance' | null};
const hairs = new Set(['afro', 'braids', 'twists', 'short']);
const accessories = new Set(['none', 'glasses', 'bow', 'star', 'beard']);

function roomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(bytes, byte => alphabet[byte % alphabet.length]).join('');
}

function asRemote(peer: WirePeer): RemotePeer {
  return {
    id: peer.id, name: peer.name, x: peer.x, z: peer.z, rot: peer.rot,
    color: peer.appearance.color, skin: peer.appearance.skin,
    hair: (hairs.has(peer.appearance.hair) ? peer.appearance.hair : 'afro') as HairStyle,
    hairColor: peer.appearance.hairColor ?? '#241815',
    bottom: peer.appearance.bottom ?? '#243044',
    hat: (peer.appearance.hat === 'beanie' || peer.appearance.hat === 'beret' || peer.appearance.hat === 'none' || peer.appearance.hat === 'santa' ? peer.appearance.hat : 'santa') as HatStyle,
    accessory: (accessories.has(peer.appearance.accessory) ? peer.appearance.accessory : 'none') as Accessory,
    emote: peer.emote,
  };
}

export default function OnlinePanel({appearance, onPeers}: {appearance: Preferences; onPeers: (peers: RemotePeer[]) => void}) {
  const {t} = useI18n();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [persisted, setPersisted] = useState(false);
  const [status, setStatus] = useState<'offline' | 'connecting' | 'connected'>('offline');
  const [code, setCode] = useState('');
  const [draft, setDraft] = useState('');
  const [name, setName] = useState('Awa');
  const [selfId, setSelfId] = useState('');
  const [player, setPlayer] = useState('');
  const [peers, setPeers] = useState<WirePeer[]>([]);
  const [chat, setChat] = useState<{id: string; name: string; text: string}[]>([]);
  const [message, setMessage] = useState('');
  const [note, setNote] = useState('');
  const [restoreId, setRestoreId] = useState('');
  const self = useRef('');
  const persistedRef = useRef(false);
  const playerRef = useRef('');
  const nameRef = useRef(name);
  const codeRef = useRef('');
  const socket = useRef<WebSocket | null>(null);
  const send = useRef<(payload: object) => void>(() => {});
  const appearanceRef = useRef(appearance);
  useEffect(() => { appearanceRef.current = appearance; }, [appearance]);
  useEffect(() => { persistedRef.current = persisted; playerRef.current = player; nameRef.current = name; codeRef.current = code; }, [persisted, player, name, code]);

  useEffect(() => {
    function boot() {
      const params = new URLSearchParams(window.location.search);
      const room = params.get('room');
      if (room) setDraft(room.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 4));
      try {
        const saved = localStorage.getItem('oye.online-name');
        if (saved) setName(saved);
        let id = localStorage.getItem('oye.player-id');
        if (!id) {
          id = crypto.randomUUID();
          localStorage.setItem('oye.player-id', id);
        }
        setPlayer(id);
      } catch { /* Storage is optional. */ }
    }
    boot();
    const override = new URLSearchParams(window.location.search).get('realtime');
    const loopback = override && /^ws:\/\/(127\.0\.0\.1|localhost):8787$/.test(override) ? override : null;
    fetch('/api/config').then(response => response.json()).then(config => {
      setPersisted(config.persisted === true);
      setUrl(loopback ?? (typeof config.realtimeUrl === 'string' ? config.realtimeUrl : null));
    }).catch(() => setUrl(loopback));
    return bindOnline({
      pose: pose => send.current({type: 'move', ...pose}),
      score: ({game, score}) => {
        send.current({type: 'score', game, score});
        if (!persistedRef.current || !playerRef.current) return;
        const look = appearanceRef.current;
        void fetch('/api/scores', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({
          playerId: playerRef.current, name: nameRef.current, game, score, room: codeRef.current,
          appearance: {color: look.color, skin: look.skin, hair: look.hair, accessory: look.accessory},
        })});
      },
    });
  }, []);

  useEffect(() => () => socket.current?.close(), []);

  function publish(list: WirePeer[]) {
    setPeers(list);
    onPeers(list.filter(peer => peer.id !== self.current).map(asRemote));
  }

  async function resume() {
    if (!persisted) return;
    const response = await fetch('/api/profile?id=' + encodeURIComponent(restoreId));
    const data = await response.json() as {player?: {id?: string; name?: string} | null};
    if (!data.player?.id || !data.player.name) {
      setNote(t.online.restoreMissing);
      return;
    }
    try { localStorage.setItem('oye.player-id', data.player.id); } catch { /* optional */ }
    setPlayer(data.player.id);
    setName(data.player.name);
    setNote(t.online.restored);
  }

  function connect(nextCode: string) {
    if (!url) return;
    const room = nextCode.toUpperCase();
    if (!/^[A-Z2-9]{4}$/.test(room)) return;
    const display = name.trim().slice(0, 20) || 'Awa';
    try { localStorage.setItem('oye.online-name', display); } catch { /* optional */ }
    socket.current?.close();
    const ws = new WebSocket(realtimeSocketUrl(url, room));
    socket.current = ws;
    setStatus('connecting');
    setCode(room);
    ws.onopen = () => {
      send.current = payload => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(payload)); };
      send.current({
        type: 'hello', room, name: display,
        appearance: {color: appearanceRef.current.color, skin: appearanceRef.current.skin, hair: appearanceRef.current.hair, accessory: appearanceRef.current.accessory, hairColor: appearanceRef.current.hairColor, bottom: appearanceRef.current.bottom, hat: appearanceRef.current.hat},
      });
      if (persisted && player) {
        void fetch('/api/profile', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({
          id: player, name: display,
          appearance: {color: appearanceRef.current.color, skin: appearanceRef.current.skin, hair: appearanceRef.current.hair, accessory: appearanceRef.current.accessory, hairColor: appearanceRef.current.hairColor, bottom: appearanceRef.current.bottom, hat: appearanceRef.current.hat},
        })});
      }
    };
    ws.onmessage = event => {
      const data = JSON.parse(String(event.data)) as {type: string; selfId?: string; peers?: WirePeer[]; id?: string; name?: string; text?: string; reason?: string};
      if (data.type === 'welcome' && data.selfId && data.peers) {
        self.current = data.selfId;
        setStatus('connected');
        setSelfId(data.selfId);
        publish(data.peers);
      } else if (data.type === 'peers' && data.peers) publish(data.peers);
      else if (data.type === 'chat' && data.id && data.name && data.text) setChat(prev => [...prev, {id: data.id!, name: data.name!, text: data.text!}].slice(-20));
      else if (data.type === 'reject') setNote(t.online.rejected);
    };
    ws.onclose = () => {
      setStatus('offline');
      send.current = () => {};
      onPeers([]);
    };
  }

  const invite = code && typeof window !== 'undefined' ? `${window.location.origin}/?room=${code}` : '';
  return <>
    <button className="panel arcade-button" aria-label={t.online.open} aria-expanded={open} onClick={() => setOpen(value => !value)}>👥 <span>{t.online.open}</span></button>
    {open && <section className="panel online-panel" aria-label={t.online.title}>
      <header><strong>{t.online.title}</strong><button aria-label={t.campus.closeSettings} onClick={() => setOpen(false)}>×</button></header>
      {!url ? <p>{t.online.offline}</p> : <>
        {!persisted && <p>{t.online.localOnly}</p>}
        <p role="status">{status === 'connected' ? t.online.connected : status === 'connecting' ? t.online.connecting : t.online.offline}</p>
        <label>{t.online.name}<input value={name} maxLength={20} onChange={event => setName(event.target.value)}/></label>
        <div className="online-actions">
          <button onClick={() => connect(roomCode())} disabled={!url || status === 'connecting'}>{t.online.create}</button>
          <label>{t.online.code}<input value={draft} maxLength={4} onChange={event => setDraft(event.target.value.toUpperCase())}/></label>
          <button onClick={() => connect(draft)} disabled={!url || draft.length !== 4}>{t.online.join}</button>
        </div>
        {code && <p>Code <strong data-testid="room-code">{code}</strong></p>}
        {invite && <button onClick={() => { void navigator.clipboard.writeText(invite).then(() => setNote(t.online.copied)).catch(() => setNote(invite)); }}>{t.online.copy}</button>}
        {player && <p>ID <code>{player}</code></p>}
        <form onSubmit={event => { event.preventDefault(); void resume(); }}>
          <label>{t.online.restore}<input value={restoreId} maxLength={36} onChange={event => setRestoreId(event.target.value.trim())}/></label>
          <button disabled={!persisted || restoreId.length < 32}>{t.online.restoreAction}</button>
        </form>
        <h3>{t.online.players}</h3>
        <ul data-testid="online-peers">
          {peers.map(peer => <li key={peer.id} data-peer-id={peer.id} data-x={peer.x.toFixed(1)} data-z={peer.z.toFixed(1)}>{peer.name}{peer.id === selfId ? ` (${t.online.you})` : ''}</li>)}
        </ul>
        {peers.length < 2 && status === 'connected' && <p>{t.online.empty}</p>}
        <form onSubmit={event => { event.preventDefault(); if (!message.trim()) return; send.current({type: 'chat', text: message.trim()}); setMessage(''); }}>
          <label>{t.online.chat}<input value={message} maxLength={200} onChange={event => setMessage(event.target.value)}/></label>
          <button>{t.online.send}</button>
        </form>
        <ul aria-live="polite">{chat.map((line, index) => <li key={`${line.id}-${index}`}><b>{line.name}</b> {line.text}</li>)}</ul>
      </>}
      {note && <p role="status">{note}</p>}
    </section>}
  </>;
}

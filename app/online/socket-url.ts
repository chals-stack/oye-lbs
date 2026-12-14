/** Local Node server takes the room inside the hello message. PartyServer addresses one Durable Object per room. */
export function realtimeSocketUrl(base: string, room: string) {
  const trimmed = base.trim().replace(/\/$/, '');
  if (/^wss?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(trimmed)) return trimmed;
  const url = new URL(trimmed.replace(/^ws/i, 'http'));
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
  url.pathname = `/parties/main/${encodeURIComponent(room.toUpperCase())}`;
  url.search = '';
  url.hash = '';
  return url.toString();
}

import {database} from '../../db';
import {cleanAppearance, cleanName, cleanRoom, GAMES, SCORE_LIMITS, TICKET_REWARDS, type GameId} from '../../../realtime/protocol';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const game = new URL(request.url).searchParams.get('game') ?? '';
  if (!(GAMES as readonly string[]).includes(game)) return Response.json({error: 'invalid'}, {status: 400});
  const sql = database();
  if (!sql) return Response.json({persisted: false, rows: []});
  const rows = await sql`
    select players.display_name as name, scores.score
    from scores
    join players on players.id = scores.player_id
    where scores.game = ${game}
    order by scores.score desc, scores.created_at asc
    limit 8
  `;
  return Response.json({persisted: true, rows});
}

export async function POST(request: Request) {
  const sql = database();
  if (!sql) return Response.json({persisted: false});
  const body = await request.json().catch(() => null) as {playerId?: unknown; name?: unknown; appearance?: unknown; game?: unknown; score?: unknown; room?: unknown} | null;
  const name = cleanName(body?.name);
  const appearance = cleanAppearance(body?.appearance);
  const game = body?.game;
  const score = typeof body?.score === 'number' ? Math.round(body.score) : NaN;
  if (typeof body?.playerId !== 'string' || !uuid.test(body.playerId) || !name || !appearance) {
    return Response.json({error: 'invalid'}, {status: 400});
  }
  if (typeof game !== 'string' || !(GAMES as readonly string[]).includes(game)) {
    return Response.json({error: 'invalid'}, {status: 400});
  }
  const limits = SCORE_LIMITS[game as GameId];
  const reward = TICKET_REWARDS[game as GameId];
  if (!Number.isInteger(score) || score < limits.min || score > limits.max || score < reward.goal) {
    return Response.json({error: 'score'}, {status: 400});
  }
  const recent = await sql`
    select created_at from scores
    where player_id = ${body.playerId}::uuid and game = ${game}
    order by created_at desc limit 1
  `;
  const last = recent[0] as {created_at: string} | undefined;
  if (last && Date.now() - new Date(last.created_at).getTime() < 15000) {
    return Response.json({error: 'rate'}, {status: 429});
  }
  const room = cleanRoom(body?.room) || null;
  await sql`
    insert into players (id, display_name, appearance)
    values (${body.playerId}::uuid, ${name}, ${JSON.stringify(appearance)}::jsonb)
    on conflict (id) do update set display_name = excluded.display_name, appearance = excluded.appearance, updated_at = now()
  `;
  await sql`
    insert into scores (player_id, game, score, room_code)
    values (${body.playerId}::uuid, ${game}, ${score}, ${room})
  `;
  await sql`update players set tickets = tickets + ${reward.tickets}, updated_at = now() where id = ${body.playerId}::uuid`;
  return Response.json({persisted: true, tickets: reward.tickets});
}

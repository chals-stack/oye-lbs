import {database} from '../../db';
import {cleanAppearance, cleanName} from '../../../realtime/protocol';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const sql = database();
  if (!sql) return Response.json({persisted: false});
  const id = new URL(request.url).searchParams.get('id') ?? '';
  if (!uuid.test(id)) return Response.json({error: 'invalid'}, {status: 400});
  const rows = await sql`select id, display_name, appearance, tickets from players where id = ${id}::uuid`;
  const player = rows[0] as {id: string; display_name: string; appearance: unknown; tickets: number} | undefined;
  if (!player) return Response.json({persisted: true, player: null});
  return Response.json({persisted: true, player: {id: player.id, name: player.display_name, appearance: player.appearance, tickets: player.tickets}});
}

export async function POST(request: Request) {
  const sql = database();
  if (!sql) return Response.json({persisted: false});
  const body = await request.json().catch(() => null) as {id?: unknown; name?: unknown; appearance?: unknown} | null;
  const name = cleanName(body?.name);
  const appearance = cleanAppearance(body?.appearance);
  if (typeof body?.id !== 'string' || !uuid.test(body.id) || !name || !appearance) {
    return Response.json({error: 'invalid'}, {status: 400});
  }
  await sql`
    insert into players (id, display_name, appearance)
    values (${body.id}::uuid, ${name}, ${JSON.stringify(appearance)}::jsonb)
    on conflict (id) do update set display_name = excluded.display_name, appearance = excluded.appearance, updated_at = now()
  `;
  return Response.json({persisted: true});
}

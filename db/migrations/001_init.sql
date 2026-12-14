-- Oye profiles and validated scores. Apply in the Neon SQL editor, or with
-- `psql "$DATABASE_URL" -f db/migrations/001_init.sql`.

create table if not exists players (
  id uuid primary key,
  display_name text not null check (char_length(display_name) between 1 and 20),
  appearance jsonb not null,
  tickets integer not null default 0 check (tickets >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists scores (
  id bigint generated always as identity primary key,
  player_id uuid not null references players (id),
  game text not null check (game in ('match', 'ride', 'memory', 'drop')),
  score integer not null check (score > 0),
  room_code text,
  created_at timestamptz not null default now()
);

create index if not exists scores_player_game_created_idx
  on scores (player_id, game, created_at desc);

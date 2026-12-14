-- Allow the two new campus games. Run after 001_init.sql.

alter table scores drop constraint if exists scores_game_check;
alter table scores add constraint scores_game_check
  check (game in ('match', 'ride', 'memory', 'drop', 'catch', 'snowball'));

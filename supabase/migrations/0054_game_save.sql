-- =====================================================================
-- 0054: Treasure Hunt save for solo games (owner, Dec 2026)
-- =====================================================================
-- A solo Treasure Hunt is saved by itself while you play (no save button):
-- the map, the round, the words in the bag, opened chests, beaten oni, open
-- gates and doors, hearts, coins and the exact spot the hero stands on.
-- Next time the start menu offers "Continue". One save per player (a new
-- save replaces the old one); races are never saved.
-- The game decides what is inside the save (a small JSON object, at most
-- 64 KB); the database only keeps it for the player. Nobody can read the
-- table directly: only the player's own save, through the 3 functions below.
--
-- Needs 0001. Safe to run more than once. No existing data changed.

create table if not exists public.game_saves (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and pg_column_size(data) <= 65536),
  updated_at timestamptz not null default now()
);
alter table public.game_saves enable row level security;
revoke all on public.game_saves from anon, authenticated;

/** Save (or replace) the player's game. Returns {ok} or {ok: false, error}. */
create or replace function public.game_save(p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' then
    return jsonb_build_object('ok', false, 'error', 'bad_save');
  end if;
  if pg_column_size(p_data) > 65536 then
    return jsonb_build_object('ok', false, 'error', 'too_big');
  end if;
  insert into public.game_saves (user_id, data, updated_at)
  values (v_me, p_data, now())
  on conflict (user_id) do update set data = excluded.data, updated_at = now();
  return jsonb_build_object('ok', true);
end;
$$;

/** The player's saved game (null = none). */
create or replace function public.game_load()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  return (select data from public.game_saves where user_id = v_me);
end;
$$;

/** "New game": forget the player's save. */
create or replace function public.game_clear()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  delete from public.game_saves where user_id = v_me;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.game_save(jsonb), public.game_load(), public.game_clear() from public, anon, authenticated;
grant execute on function public.game_save(jsonb), public.game_load(), public.game_clear() to authenticated;

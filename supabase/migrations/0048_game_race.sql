-- =====================================================================
-- 0048: Game World multiplayer race (owner, Dec 2026)
-- =====================================================================
-- Rooms of 2–4 players. Make a room → share its 4-letter code → friends
-- join → the host presses Start. Everyone gets the same sentences and the
-- same chests (the room's seed). Each right word is hidden in as many
-- chests as there are players; a chest can be taken by one player only and
-- each player may hold one copy of each right word. The first to fill all
-- 3 sentences wins; the others get 60 seconds more, then the race ends.
-- No prizes for now (owner: "C"). Moving heroes and emoji go over Supabase
-- Realtime Broadcast (nothing stored); everything that decides who wins is
-- checked here.
-- Chest numbers: right word w (0–2), copy c → w*10 + c; wrong words 100–111.
--
-- Needs 0001, 0047. Safe to run more than once. No existing data changed.

create table if not exists public.game_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{4}$'),
  host uuid references public.profiles (id) on delete set null,
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'done')),
  seed int not null,
  n_players int,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  first_finish_at timestamptz,
  ended_at timestamptz
);
create table if not exists public.game_room_players (
  room_id uuid not null references public.game_rooms (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  slot int not null check (slot between 1 and 4),
  name text not null,
  hero text not null check (hero in ('explorer', 'ninja', 'robot', 'fox')),
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  finished_at timestamptz,
  place int,
  primary key (room_id, user_id),
  unique (room_id, slot)
);
create table if not exists public.game_room_chests (
  room_id uuid not null references public.game_rooms (id) on delete cascade,
  chest int not null check ((chest between 0 and 29 and chest % 10 < 4) or chest between 100 and 111),
  taken_by uuid references public.profiles (id) on delete set null,
  taken_at timestamptz,
  primary key (room_id, chest)
);
create index if not exists game_room_players_user on public.game_room_players (user_id);
create index if not exists game_rooms_created on public.game_rooms (created_at);
alter table public.game_rooms enable row level security;
alter table public.game_room_players enable row level security;
alter table public.game_room_chests enable row level security;
revoke all on public.game_rooms, public.game_room_players, public.game_room_chests from anon, authenticated;

-- my row in a room (active = not left); raises when I am not in it
create or replace function public._game_me(p_room uuid)
returns public.game_room_players
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_p public.game_room_players;
begin
  select * into v_p from public.game_room_players
  where room_id = p_room and user_id = public.require_active_user() and left_at is null;
  if not found then
    raise exception 'not_in_room';
  end if;
  return v_p;
end;
$$;

-- leave every room I am still in (when making or joining another)
create or replace function public._game_leave_all(p_me uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  for r in select room_id from public.game_room_players where user_id = p_me and left_at is null loop
    update public.game_room_players set left_at = now() where room_id = r.room_id and user_id = p_me;
    -- the next player becomes host; an empty waiting room closes
    update public.game_rooms g set host = (
      select user_id from public.game_room_players
      where room_id = g.id and left_at is null order by slot limit 1)
    where g.id = r.room_id and g.host = p_me;
    update public.game_rooms set status = 'done', ended_at = now()
    where id = r.room_id and status = 'waiting' and host is null;
  end loop;
end;
$$;

-- the race ends: everyone finished, 60 s after the winner, or after 15 minutes
create or replace function public._game_maybe_end(p_room uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_r public.game_rooms;
  v_left int;
begin
  select * into v_r from public.game_rooms where id = p_room for update;
  if v_r.status <> 'playing' then
    return;
  end if;
  select count(*) into v_left from public.game_room_players
  where room_id = p_room and left_at is null and finished_at is null;
  if v_left > 0 and coalesce(v_r.first_finish_at > now() - interval '60 seconds', true)
     and v_r.started_at > now() - interval '15 minutes' then
    return;
  end if;
  -- places for the rest: most right words first, then who joined first
  with ranked as (
    select p.user_id, row_number() over (order by
      (select count(distinct c.chest / 10) from public.game_room_chests c
       where c.room_id = p_room and c.taken_by = p.user_id and c.chest < 30) desc, p.slot) as n
    from public.game_room_players p
    where p.room_id = p_room and p.finished_at is null
  )
  update public.game_room_players p
  set place = (select count(*) from public.game_room_players f where f.room_id = p_room and f.finished_at is not null) + ranked.n
  from ranked
  where p.room_id = p_room and p.user_id = ranked.user_id;
  update public.game_rooms set status = 'done', ended_at = now() where id = p_room;
end;
$$;

/** Make a room (you are the host). Needs a hero name (0047). */
create or replace function public.game_create_room(p_hero text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_name text := (select name from public.game_heroes where user_id = v_me);
  v_code text;
  v_id uuid;
  v_letters text := 'ABCDEFGHJKLMNPQRSTUVWXYZ';
begin
  if v_name is null then
    return jsonb_build_object('ok', false, 'error', 'name_needed');
  end if;
  if coalesce(p_hero, '') not in ('explorer', 'ninja', 'robot', 'fox') then
    raise exception 'invalid_request';
  end if;
  if (select count(*) from public.game_rooms where host = v_me and created_at > now() - interval '1 hour') >= 20 then
    return jsonb_build_object('ok', false, 'error', 'too_many_rooms');
  end if;
  -- tidy up: rooms older than a day are no longer needed
  delete from public.game_rooms where created_at < now() - interval '1 day';
  perform public._game_leave_all(v_me);
  loop
    v_code := '';
    for i in 1..4 loop
      v_code := v_code || substr(v_letters, 1 + floor(random() * length(v_letters))::int, 1);
    end loop;
    exit when not exists (select 1 from public.game_rooms where code = v_code);
  end loop;
  insert into public.game_rooms (code, host, seed) values (v_code, v_me, 1 + floor(random() * 999999)::int)
  returning id into v_id;
  insert into public.game_room_players (room_id, user_id, slot, name, hero) values (v_id, v_me, 1, v_name, p_hero);
  return jsonb_build_object('ok', true, 'room', v_id, 'code', v_code);
end;
$$;

/** Join a waiting room with its 4-letter code. */
create or replace function public.game_join_room(p_code text, p_hero text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_name text := (select name from public.game_heroes where user_id = v_me);
  v_r public.game_rooms;
  v_slot int;
begin
  if v_name is null then
    return jsonb_build_object('ok', false, 'error', 'name_needed');
  end if;
  if coalesce(p_hero, '') not in ('explorer', 'ninja', 'robot', 'fox') then
    raise exception 'invalid_request';
  end if;
  select * into v_r from public.game_rooms where code = upper(btrim(coalesce(p_code, ''))) for update;
  if not found or v_r.status = 'done' then
    return jsonb_build_object('ok', false, 'error', 'room_not_found');
  end if;
  if exists (select 1 from public.game_room_players where room_id = v_r.id and user_id = v_me and left_at is null) then
    return jsonb_build_object('ok', true, 'room', v_r.id, 'code', v_r.code);
  end if;
  if v_r.status <> 'waiting' then
    return jsonb_build_object('ok', false, 'error', 'room_started');
  end if;
  if (select count(*) from public.game_room_players where room_id = v_r.id and left_at is null) >= 4 then
    return jsonb_build_object('ok', false, 'error', 'room_full');
  end if;
  perform public._game_leave_all(v_me);
  -- a player who left can come back; slots are never reused by someone else
  delete from public.game_room_players where room_id = v_r.id and user_id = v_me;
  select s into v_slot from generate_series(1, 4) s
  where s not in (select slot from public.game_room_players where room_id = v_r.id) order by s limit 1;
  if v_slot is null then
    return jsonb_build_object('ok', false, 'error', 'room_full');
  end if;
  insert into public.game_room_players (room_id, user_id, slot, name, hero) values (v_r.id, v_me, v_slot, v_name, p_hero);
  return jsonb_build_object('ok', true, 'room', v_r.id, 'code', v_r.code);
end;
$$;

/** Everything a player in the room needs: players, taken chests, times. */
create or replace function public.game_room_state(p_room uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me public.game_room_players := public._game_me(p_room);
  v_r public.game_rooms;
begin
  perform public._game_maybe_end(p_room);
  select * into v_r from public.game_rooms where id = p_room;
  return jsonb_build_object(
    'status', v_r.status,
    'code', v_r.code,
    'seed', v_r.seed,
    'n', coalesce(v_r.n_players, (select count(*) from public.game_room_players where room_id = p_room and left_at is null)),
    'me', v_me.slot,
    'host', (select slot from public.game_room_players where room_id = p_room and user_id = v_r.host),
    'now', floor(extract(epoch from clock_timestamp()) * 1000),
    'start', floor(extract(epoch from v_r.started_at) * 1000),
    'first', floor(extract(epoch from v_r.first_finish_at) * 1000),
    'players', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slot', p.slot, 'name', p.name, 'hero', p.hero, 'left', p.left_at is not null,
        'done', p.finished_at is not null, 'place', p.place,
        'words', (select count(distinct c.chest / 10) from public.game_room_chests c
                  where c.room_id = p_room and c.taken_by = p.user_id and c.chest < 30)
      ) order by p.slot)
      from public.game_room_players p where p.room_id = p_room), '[]'),
    'chests', coalesce((
      select jsonb_agg(jsonb_build_array(c.chest, p.slot))
      from public.game_room_chests c
      join public.game_room_players p on p.room_id = c.room_id and p.user_id = c.taken_by
      where c.room_id = p_room), '[]')
  );
end;
$$;

/** Host: start the race (2–4 players); it begins 4 seconds later. */
create or replace function public.game_start_room(p_room uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me public.game_room_players := public._game_me(p_room);
  v_r public.game_rooms;
  v_n int;
begin
  select * into v_r from public.game_rooms where id = p_room for update;
  if v_r.host is distinct from v_me.user_id then
    return jsonb_build_object('ok', false, 'error', 'not_host');
  end if;
  if v_r.status <> 'waiting' then
    return jsonb_build_object('ok', false, 'error', 'room_started');
  end if;
  select count(*) into v_n from public.game_room_players where room_id = p_room and left_at is null;
  if v_n < 2 then
    return jsonb_build_object('ok', false, 'error', 'need_players');
  end if;
  update public.game_rooms set status = 'playing', n_players = v_n, started_at = now() + interval '4 seconds' where id = p_room;
  return jsonb_build_object('ok', true);
end;
$$;

/** Open a chest first: the word is yours (one copy of each right word, 5 words at most). */
create or replace function public.game_take_chest(p_room uuid, p_chest int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me public.game_room_players := public._game_me(p_room);
  v_r public.game_rooms;
begin
  select * into v_r from public.game_rooms where id = p_room;
  if v_r.status <> 'playing' or v_r.started_at > now() or v_me.finished_at is not null then
    return jsonb_build_object('ok', false, 'error', 'not_playing');
  end if;
  if p_chest is null or not ((p_chest between 0 and 29 and p_chest % 10 < v_r.n_players) or p_chest between 100 and 111) then
    raise exception 'invalid_request';
  end if;
  if (select count(*) from public.game_room_chests where room_id = p_room and taken_by = v_me.user_id) >= 5 then
    return jsonb_build_object('ok', false, 'error', 'bag_full');
  end if;
  if p_chest < 30 and exists (select 1 from public.game_room_chests
      where room_id = p_room and taken_by = v_me.user_id and chest < 30 and chest / 10 = p_chest / 10) then
    return jsonb_build_object('ok', false, 'error', 'have_word');
  end if;
  insert into public.game_room_chests (room_id, chest, taken_by, taken_at) values (p_room, p_chest, v_me.user_id, now())
  on conflict (room_id, chest) do update set taken_by = excluded.taken_by, taken_at = excluded.taken_at
  where public.game_room_chests.taken_by is null;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'taken');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

/** Put a word back: its chest closes again for everyone. */
create or replace function public.game_drop_chest(p_room uuid, p_chest int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me public.game_room_players := public._game_me(p_room);
begin
  if v_me.finished_at is null then
    update public.game_room_chests set taken_by = null, taken_at = null
    where room_id = p_room and chest = p_chest and taken_by = v_me.user_id;
  end if;
end;
$$;

/** All 3 sentences filled: checked against the words you hold. Returns your place. */
create or replace function public.game_finish_race(p_room uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me public.game_room_players := public._game_me(p_room);
  v_r public.game_rooms;
  v_place int;
begin
  select * into v_r from public.game_rooms where id = p_room for update;
  if v_me.finished_at is not null then
    return jsonb_build_object('ok', true, 'place', v_me.place);
  end if;
  if v_r.status <> 'playing' then
    return jsonb_build_object('ok', false, 'error', 'not_playing');
  end if;
  if (select count(distinct chest / 10) from public.game_room_chests
      where room_id = p_room and taken_by = v_me.user_id and chest < 30) < 3 then
    return jsonb_build_object('ok', false, 'error', 'missing_words');
  end if;
  v_place := 1 + (select count(*) from public.game_room_players where room_id = p_room and finished_at is not null);
  update public.game_room_players set finished_at = now(), place = v_place where room_id = p_room and user_id = v_me.user_id;
  update public.game_rooms set first_finish_at = coalesce(first_finish_at, now()) where id = p_room;
  perform public._game_maybe_end(p_room);
  return jsonb_build_object('ok', true, 'place', v_place);
end;
$$;

/** Leave the room (the next player becomes host). */
create or replace function public.game_leave_room(p_room uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me public.game_room_players := public._game_me(p_room);
begin
  perform public._game_leave_all(v_me.user_id);
  perform public._game_maybe_end(p_room);
end;
$$;

revoke all on function public._game_me(uuid), public._game_leave_all(uuid), public._game_maybe_end(uuid),
  public.game_create_room(text), public.game_join_room(text, text), public.game_room_state(uuid),
  public.game_start_room(uuid), public.game_take_chest(uuid, int), public.game_drop_chest(uuid, int),
  public.game_finish_race(uuid), public.game_leave_room(uuid)
  from public, anon, authenticated;
grant execute on function public.game_create_room(text), public.game_join_room(text, text), public.game_room_state(uuid),
  public.game_start_room(uuid), public.game_take_chest(uuid, int), public.game_drop_chest(uuid, int),
  public.game_finish_race(uuid), public.game_leave_room(uuid)
  to authenticated;

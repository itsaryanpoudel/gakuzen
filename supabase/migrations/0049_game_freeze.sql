-- =====================================================================
-- 0049: Treasure Race freeze attacks (owner, Dec 2026)
-- =====================================================================
-- The room host can turn "❄️ Freeze attacks" on in the lobby. Then a magic
-- orb that hits another hero freezes them for 5 seconds (they can break the
-- ice early by answering a word question; that part is only on screen).
-- After a freeze the hero has 3 seconds of shield, and each player can
-- freeze someone at most once every 8 seconds; both are checked here. The
-- results show how many times each player froze others / was frozen.
-- The hit itself is seen by the shooter's screen (no prizes yet, owner "C").
--
-- Needs 0048. Safe to run more than once. Existing rooms keep freeze off.

alter table public.game_rooms add column if not exists freeze_on boolean not null default false;
alter table public.game_room_players add column if not exists froze int not null default 0;
alter table public.game_room_players add column if not exists frozen int not null default 0;
alter table public.game_room_players add column if not exists frozen_at timestamptz;
alter table public.game_room_players add column if not exists shot_at timestamptz;

-- host only, before the start
create or replace function public.game_set_room_freeze(p_room uuid, p_on boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me public.game_room_players := public._game_me(p_room);
  v_r public.game_rooms;
begin
  select * into v_r from public.game_rooms where id = p_room for update;
  if v_r.host is distinct from v_me.user_id then
    return jsonb_build_object('ok', false, 'error', 'not_host');
  end if;
  if v_r.status <> 'waiting' then
    return jsonb_build_object('ok', false, 'error', 'room_started');
  end if;
  update public.game_rooms set freeze_on = coalesce(p_on, false) where id = p_room;
  return jsonb_build_object('ok', true);
end;
$$;

-- my orb hit the hero in slot p_slot
create or replace function public.game_freeze_player(p_room uuid, p_slot int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me public.game_room_players := public._game_me(p_room);
  v_r public.game_rooms;
  v_t public.game_room_players;
begin
  select * into v_r from public.game_rooms where id = p_room;
  if not v_r.freeze_on then
    return jsonb_build_object('ok', false, 'error', 'freeze_off');
  end if;
  if v_r.status <> 'playing' or v_r.started_at > now() or v_me.finished_at is not null then
    return jsonb_build_object('ok', false, 'error', 'not_playing');
  end if;
  select * into v_t from public.game_room_players
  where room_id = p_room and slot = p_slot and left_at is null and finished_at is null and user_id <> v_me.user_id
  for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'no_target');
  end if;
  -- lock my row too (two quick shots at once)
  select * into v_me from public.game_room_players where room_id = p_room and user_id = v_me.user_id for update;
  if v_me.shot_at > now() - interval '8 seconds' then
    return jsonb_build_object('ok', false, 'error', 'cooldown');
  end if;
  -- 5 s frozen + 3 s shield
  if v_t.frozen_at > now() - interval '8 seconds' then
    return jsonb_build_object('ok', false, 'error', 'shielded');
  end if;
  update public.game_room_players set frozen = frozen + 1, frozen_at = now()
  where room_id = p_room and user_id = v_t.user_id;
  update public.game_room_players set froze = froze + 1, shot_at = now()
  where room_id = p_room and user_id = v_me.user_id;
  return jsonb_build_object('ok', true);
end;
$$;

-- room state now also says if freeze is on, and per player froze / frozen / when frozen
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
    'freeze', v_r.freeze_on,
    'players', coalesce((
      select jsonb_agg(jsonb_build_object(
        'slot', p.slot, 'name', p.name, 'hero', p.hero, 'left', p.left_at is not null,
        'done', p.finished_at is not null, 'place', p.place,
        'froze', p.froze, 'frozen', p.frozen, 'fz', floor(extract(epoch from p.frozen_at) * 1000),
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

revoke all on function public.game_set_room_freeze(uuid, boolean), public.game_freeze_player(uuid, int)
  from public, anon, authenticated;
grant execute on function public.game_set_room_freeze(uuid, boolean), public.game_freeze_player(uuid, int)
  to authenticated;

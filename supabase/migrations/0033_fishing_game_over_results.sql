-- =====================================================================
-- 0033: Kanji Fishing — 2 wrong fish = game over; Admin match results
-- (owner, Dec 2026)
-- =====================================================================
--   - Normal rounds (not battles): the 2nd wrong fish ends the round
--     ("game over"). A wrong fish still takes 3 s off the clock. The fish
--     caught before it count as usual. A kanji that swims away is not a
--     wrong fish.
--     finish_fishing_round accepts a round that ended early after 2 wrong
--     fish, ignores everything sent after the 2nd one, and returns
--     game_over.
--   - admin_fishing_results: every finished round and battle for
--     Admin → Kanji Fishing (search by username, filter rounds/battles).
-- Safe to run more than once. Changes no existing data. Needs 0023 and 0032.

-- Finish: events in order {"q": question id, "r": "c" | "m" | "w"}. Each
-- word counts once; a wrong fish takes 3 s off the 60-second round, and the
-- 2nd wrong fish ends it. Otherwise the round may not end before
-- (60 − 3 × wrong − 10) seconds.
create or replace function public.finish_fishing_round(p_game uuid, p_events jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_g public.fishing_games;
  v_e jsonb;
  v_q text;
  v_r text;
  v_w jsonb;
  v_seen text[] := '{}';
  v_caught int := 0;
  v_missed int := 0;
  v_wrong int := 0;
  v_strikes int := 0;
  v_combo int := 0;
  v_best_combo int := 0;
  v_kg numeric := 0;
  v_secs numeric;
  v_heaviest public.fishing_catches;
  v_prev_max numeric;
begin
  select * into v_g from public.fishing_games where id = p_game and user_id = v_me and level = 'ALL' for update;
  if not found then
    raise exception 'fishing_not_found';
  end if;
  if v_g.finished_at is not null then
    raise exception 'fishing_finished';
  end if;
  if p_events is null or jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 300 then
    raise exception 'invalid_request';
  end if;
  -- 0033: the 2nd wrong fish ends the round; anything after it is ignored
  v_wrong := least((select count(*) from jsonb_array_elements(p_events) e where e ->> 'r' = 'w'), 2);
  v_secs := extract(epoch from now() - v_g.started_at);
  if v_wrong < 2 and v_secs < greatest(60 - 3 * v_wrong, 0) - 10 then
    raise exception 'fishing_too_early';
  end if;
  v_prev_max := (select max(kg) from public.fishing_catches where user_id = v_me);

  for v_e in select value from jsonb_array_elements(p_events) loop
    v_q := v_e ->> 'q';
    v_r := v_e ->> 'r';
    if v_r = 'w' then
      v_combo := 0;
      v_strikes := v_strikes + 1;
      exit when v_strikes >= 2; -- game over
      continue;
    end if;
    if v_r not in ('c', 'm') or v_q = any (v_seen) then
      continue;
    end if;
    select w into v_w from jsonb_array_elements(v_g.words) w where w ->> 'id' = v_q;
    if not found then
      continue;
    end if;
    v_seen := v_seen || v_q;
    if v_r = 'c' then
      -- at most one fish a second
      if v_caught + 1 > greatest(v_secs, 1) then
        continue;
      end if;
      v_caught := v_caught + 1;
      v_combo := v_combo + 1;
      v_best_combo := greatest(v_best_combo, v_combo);
      v_kg := v_kg + (v_w ->> 'kg')::numeric;
      insert into public.fishing_catches (user_id, game_id, question_id, word, reading, level, kg, golden)
      select v_me, p_game, q.id, q.prompt, q.correct_answer, q.level, (v_w ->> 'kg')::numeric, coalesce((v_w ->> 'golden')::boolean, false)
      from public.questions q where q.id = v_q;
    else
      v_missed := v_missed + 1;
      v_combo := 0;
    end if;
  end loop;

  update public.fishing_games
  set finished_at = now(), caught = v_caught, missed = v_missed, wrong = v_wrong, best_combo = v_best_combo,
      total_kg = v_kg, credits = 0
  where id = p_game;
  select * into v_heaviest from public.fishing_catches where game_id = p_game order by kg desc, id limit 1;

  return jsonb_build_object(
    'caught', v_caught, 'missed', v_missed, 'wrong', v_wrong, 'game_over', v_wrong >= 2,
    'best_combo', v_best_combo, 'kg', v_kg,
    'heaviest', case when v_heaviest.id is null then null else jsonb_build_object(
      'word', v_heaviest.word, 'reading', v_heaviest.reading, 'level', v_heaviest.level, 'kg', v_heaviest.kg,
      'golden', v_heaviest.golden) end,
    'record', v_heaviest.id is not null and (v_prev_max is null or v_heaviest.kg > v_prev_max),
    'week_kg', coalesce((select b.kg from public._fishing_kg_board(v_me) b where b.user_id = v_me), 0),
    'rank', (select b.rank from public._fishing_kg_board(v_me) b where b.user_id = v_me),
    'balance', (select spendable from public.credit_totals(v_me))
  );
end;
$$;

-- Admin: finished rounds and battles, newest first.
-- p_kind: 'all' | 'round' | 'battle'; p_search: part of a username.
create or replace function public.admin_fishing_results(
  p_kind text default 'all', p_search text default null, p_limit int default 50, p_offset int default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_kind text := case when p_kind in ('round', 'battle') then p_kind else 'all' end;
  v_q text := nullif(btrim(coalesce(p_search, '')), '');
  v_limit int := least(greatest(coalesce(p_limit, 50), 1), 200);
  v_offset int := greatest(coalesce(p_offset, 0), 0);
begin
  perform public.require_admin();
  return (
    with rows as (
      select 'round'::text as kind, g.id, g.finished_at as at, g.level,
             jsonb_build_array(jsonb_build_object(
               'username', p.username, 'fish', coalesce(g.caught, 0), 'kg', coalesce(g.total_kg, 0),
               'wrong', coalesce(g.wrong, 0), 'missed', coalesce(g.missed, 0), 'credits', coalesce(g.cost, 0),
               'winner', false)) as players,
             null::text as result, coalesce(g.wrong, 0) >= 2 as game_over, false as forfeit,
             p.username as u1, null::text as u2
      from public.fishing_games g
      join public.profiles p on p.id = g.user_id
      where g.finished_at is not null and v_kind in ('all', 'round')
      union all
      select 'battle', b.id, b.finished_at, b.level,
             jsonb_build_array(
               jsonb_build_object('username', pi.username, 'fish', b.inviter_fish, 'kg', b.inviter_kg,
                 'credits', coalesce((select -sum(t.spendable_delta) from public.credit_transactions t
                                      where t.idempotency_key = 'battle-cost:' || b.id || ':' || b.inviter), 0),
                 'winner', b.winner = b.inviter),
               jsonb_build_object('username', pv.username, 'fish', b.invitee_fish, 'kg', b.invitee_kg,
                 'credits', coalesce((select -sum(t.spendable_delta) from public.credit_transactions t
                                      where t.idempotency_key = 'battle-cost:' || b.id || ':' || b.invitee), 0),
                 'winner', b.winner = b.invitee)),
             b.result, false, b.result = 'forfeit',
             pi.username, pv.username
      from public.fishing_battles b
      join public.profiles pi on pi.id = b.inviter
      join public.profiles pv on pv.id = b.invitee
      where b.status = 'finished' and v_kind in ('all', 'battle')
    ),
    hits as (
      select * from rows
      where v_q is null or u1 ilike '%' || v_q || '%' or coalesce(u2, '') ilike '%' || v_q || '%'
    )
    select jsonb_build_object(
      'total', (select count(*) from hits),
      'list', coalesce((
        select jsonb_agg(jsonb_build_object('kind', h.kind, 'id', h.id, 'at', h.at, 'level', h.level,
                                            'players', h.players, 'result', h.result, 'game_over', h.game_over,
                                            'forfeit', h.forfeit) order by h.at desc, h.id)
        from (select * from hits order by at desc, id limit v_limit offset v_offset) h
      ), '[]'::jsonb)
    )
  );
end;
$$;

revoke all on function public.finish_fishing_round(uuid, jsonb) from public, anon;
grant execute on function public.finish_fishing_round(uuid, jsonb) to authenticated;
revoke all on function public.admin_fishing_results(text, text, int, int) from public, anon;
grant execute on function public.admin_fishing_results(text, text, int, int) to authenticated;

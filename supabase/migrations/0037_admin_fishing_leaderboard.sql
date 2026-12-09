-- 0037: Admin → Kanji Fishing → Leaderboard & activity (admins only).
--   - admin_fishing_leaderboard(mode, period, sort, limit): everyone's
--     ranking (also people who hide from the public ranking), solo rounds or
--     battles, this Japan week / this Japan month / all time.
--   - admin_fishing_activity(type, search, days, limit, offset): a newest-
--     first feed of what happened (rounds, records, golden fish, battles,
--     special species, aquarium, passes).
-- Read-only: no new tables, no data changed. Safe to run more than once.
-- Needs 0023, 0025, 0030, 0032, 0034, 0035.

create or replace function public.admin_fishing_leaderboard(
  p_mode text default 'solo', p_period text default 'week', p_sort text default null, p_limit int default 100)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_mode text := case when p_mode = 'battle' then 'battle' else 'solo' end;
  v_period text := case when p_period in ('month', 'all') then p_period else 'week' end;
  v_sort text;
  v_since timestamptz;
  v_limit int := least(greatest(coalesce(p_limit, 100), 1), 200);
  v_list jsonb;
begin
  perform public.require_admin();
  v_since := case v_period
    when 'week' then public._fishing_week_start()
    when 'month' then date_trunc('month', now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo'
    else '-infinity'::timestamptz end;

  if v_mode = 'solo' then
    v_sort := case when p_sort in ('kg', 'fish', 'rounds', 'golden', 'best') then p_sort else 'kg' end;
    with g as (
      select user_id, count(*) as rounds, sum(coalesce(caught, 0)) as fish, sum(coalesce(total_kg, 0)) as kg,
             count(*) filter (where coalesce(wrong, 0) >= 2) as game_overs, max(finished_at) as last
      from public.fishing_games
      where finished_at is not null and finished_at >= v_since
      group by user_id
    ), c as (
      select user_id, count(*) filter (where golden) as golden
      from public.fishing_catches
      where game_id is not null and caught_at >= v_since
      group by user_id
    ), b as (
      select distinct on (user_id) user_id, kg, word, level
      from public.fishing_catches
      where game_id is not null and caught_at >= v_since
      order by user_id, kg desc, caught_at
    ), r as (
      select g.*, coalesce(c.golden, 0) as golden, b.kg as best_kg, b.word as best_word, b.level as best_level
      from g left join c using (user_id) left join b using (user_id)
    ), ranked as (
      select r.*, row_number() over (order by
        case v_sort when 'fish' then r.fish when 'rounds' then r.rounds when 'golden' then r.golden
                    when 'best' then coalesce(r.best_kg, 0) else r.kg end desc,
        r.kg desc, r.last desc) as rank
      from r
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'rank', x.rank, 'id', p.id, 'username', p.username, 'country', p.country_code, 'role', p.role,
      'level', public._current_level(p.id), 'suspended', p.status = 'suspended',
      'rounds', x.rounds, 'fish', x.fish, 'kg', x.kg, 'golden', x.golden, 'game_overs', x.game_overs,
      'best_kg', x.best_kg, 'best_word', x.best_word, 'best_level', x.best_level, 'last', x.last
    ) order by x.rank), '[]'::jsonb)
    into v_list
    from (select * from ranked order by rank limit v_limit) x
    join public.profiles p on p.id = x.user_id;
  else
    v_sort := case when p_sort in ('wins', 'played', 'kg', 'rate') then p_sort else 'wins' end;
    with s as (
      select inviter as user_id, inviter_kg as kg, inviter_fish as fish, result, winner, finished_at, id
      from public.fishing_battles where status = 'finished' and finished_at >= v_since
      union all
      select invitee, invitee_kg, invitee_fish, result, winner, finished_at, id
      from public.fishing_battles where status = 'finished' and finished_at >= v_since
    ), a as (
      select user_id, count(*) as played,
             count(*) filter (where winner = user_id) as wins,
             count(*) filter (where result = 'draw') as draws,
             count(*) filter (where result = 'forfeit' and winner is distinct from user_id) as forfeits,
             sum(kg) as kg, sum(fish) as fish, max(kg) as best_battle_kg, max(finished_at) as last
      from s group by user_id
    ), gc as (
      select c.user_id, count(*) filter (where c.golden) as golden
      from public.fishing_battle_catches c
      join public.fishing_battles f on f.id = c.battle_id
      where f.status = 'finished' and f.finished_at >= v_since
      group by c.user_id
    ), r as (
      select a.*, a.played - a.wins - a.draws as losses, coalesce(gc.golden, 0) as golden,
             round(100.0 * a.wins / greatest(a.played, 1)) as rate
      from a left join gc using (user_id)
    ), ranked as (
      select r.*, row_number() over (order by
        case v_sort when 'played' then r.played when 'kg' then r.kg when 'rate' then r.rate else r.wins end desc,
        r.wins desc, r.kg desc, r.last desc) as rank
      from r
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'rank', x.rank, 'id', p.id, 'username', p.username, 'country', p.country_code, 'role', p.role,
      'level', public._current_level(p.id), 'suspended', p.status = 'suspended',
      'played', x.played, 'wins', x.wins, 'draws', x.draws, 'losses', x.losses, 'forfeits', x.forfeits,
      'rate', x.rate, 'kg', x.kg, 'fish', x.fish, 'golden', x.golden, 'best_battle_kg', x.best_battle_kg, 'last', x.last
    ) order by x.rank), '[]'::jsonb)
    into v_list
    from (select * from ranked order by rank limit v_limit) x
    join public.profiles p on p.id = x.user_id;
  end if;

  return jsonb_build_object(
    'mode', v_mode, 'period', v_period, 'sort', v_sort,
    'since', case when v_period = 'all' then null else v_since end,
    'list', v_list,
    'totals', case when v_mode = 'solo' then (
        select jsonb_build_object('players', count(distinct user_id), 'rounds', count(*),
                                  'fish', coalesce(sum(caught), 0), 'kg', coalesce(sum(total_kg), 0))
        from public.fishing_games where finished_at is not null and finished_at >= v_since)
      else (
        select jsonb_build_object('battles', count(*),
                                  'players', (select count(distinct u) from public.fishing_battles f2,
                                              lateral (values (f2.inviter), (f2.invitee)) v(u)
                                              where f2.status = 'finished' and f2.finished_at >= v_since),
                                  'draws', count(*) filter (where result = 'draw'),
                                  'forfeits', count(*) filter (where result = 'forfeit'),
                                  'kg', coalesce(sum(inviter_kg + invitee_kg), 0))
        from public.fishing_battles where status = 'finished' and finished_at >= v_since)
      end
  );
end;
$$;
revoke all on function public.admin_fishing_leaderboard(text, text, text, int) from public, anon;
grant execute on function public.admin_fishing_leaderboard(text, text, text, int) to authenticated;

-- The activity feed. Types:
--   round, record (a new personal heaviest fish in a round), golden,
--   battle (finished), battle_off (invite declined / expired / cancelled),
--   species, aquarium_add, aquarium_feed, aquarium_died, pass_ask, pass_given.
-- p_type groups: all, solo, battle, golden, species, aquarium, pass.
create or replace function public.admin_fishing_activity(
  p_type text default 'all', p_search text default null, p_days int default 7,
  p_limit int default 100, p_offset int default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_type text := case when p_type in ('solo', 'battle', 'golden', 'species', 'aquarium', 'pass') then p_type else 'all' end;
  v_q text := nullif(lower(btrim(coalesce(p_search, ''))), '');
  v_since timestamptz := now() - make_interval(days => least(greatest(coalesce(p_days, 7), 1), 366));
  v_limit int := least(greatest(coalesce(p_limit, 100), 1), 200);
  v_offset int := greatest(coalesce(p_offset, 0), 0);
begin
  perform public.require_admin();
  return (
    with ev as (
      -- solo rounds
      select 'round'::text as type, 'solo'::text as grp, g.finished_at as at, g.user_id as u1, null::uuid as u2,
             jsonb_build_object('kg', coalesce(g.total_kg, 0), 'fish', coalesce(g.caught, 0),
                                'wrong', coalesce(g.wrong, 0), 'game_over', coalesce(g.wrong, 0) >= 2) as d
      from public.fishing_games g
      where g.finished_at >= v_since and v_type in ('all', 'solo')
      union all
      -- a new personal heaviest fish (solo rounds)
      select 'record', 'solo', c.caught_at, c.user_id, null,
             jsonb_build_object('word', c.word, 'reading', c.reading, 'level', c.level, 'kg', c.kg, 'before', c.prev)
      from (
        select fc.*, max(fc.kg) over (partition by fc.user_id order by fc.caught_at, fc.id
                                      rows between unbounded preceding and 1 preceding) as prev
        from public.fishing_catches fc
        where fc.game_id is not null and v_type in ('all', 'solo')
      ) c
      where c.caught_at >= v_since and c.prev is not null and c.kg > c.prev
      union all
      -- golden fish (solo rounds and battles)
      select 'golden', case when fc.game_id is null then 'battle' else 'solo' end, fc.caught_at, fc.user_id, null,
             jsonb_build_object('word', fc.word, 'reading', fc.reading, 'level', fc.level, 'kg', fc.kg,
                                'battle', fc.game_id is null)
      from public.fishing_catches fc
      where fc.golden and fc.caught_at >= v_since
        and (v_type in ('all', 'golden') or (v_type = 'solo' and fc.game_id is not null) or (v_type = 'battle' and fc.game_id is null))
      union all
      -- finished battles
      select 'battle', 'battle', b.finished_at, b.inviter, b.invitee,
             jsonb_build_object('kg1', b.inviter_kg, 'kg2', b.invitee_kg, 'fish1', b.inviter_fish, 'fish2', b.invitee_fish,
                                'result', b.result, 'winner', w.username, 'level', b.level)
      from public.fishing_battles b
      left join public.profiles w on w.id = b.winner
      where b.status = 'finished' and b.finished_at >= v_since and v_type in ('all', 'battle')
      union all
      -- invites that did not become a battle
      select 'battle_off', 'battle', b.created_at, b.inviter, b.invitee, jsonb_build_object('status', b.status)
      from public.fishing_battles b
      where b.status in ('declined', 'expired', 'cancelled') and b.created_at >= v_since and v_type in ('all', 'battle')
      union all
      -- special event species
      select 'species', 'species', sc.caught_at, sc.user_id, null,
             jsonb_build_object('name', s.name_en, 'name_ja', s.name_ja, 'rarity', s.rarity, 'credits', sc.credits)
      from public.species_catches sc
      join public.species s on s.id = sc.species_id
      where sc.caught_at >= v_since and v_type in ('all', 'species')
      union all
      -- aquarium: fish added / fed (from the credit history) / died (time ran out)
      select 'aquarium_add', 'aquarium', f.added_at, f.user_id, null,
             jsonb_build_object('word', f.word, 'level', f.level, 'kg', f.kg, 'golden', f.golden)
      from public.aquarium_fish f
      where f.added_at >= v_since and v_type in ('all', 'aquarium')
      union all
      select 'aquarium_feed', 'aquarium', t.created_at, t.user_id, null,
             jsonb_build_object('word', regexp_replace(t.reason, '^Aquarium: fed ', ''), 'credits', -t.spendable_delta)
      from public.credit_transactions t
      where t.kind = 'aquarium' and t.idempotency_key like 'aquarium-feed:%' and t.created_at >= v_since
        and v_type in ('all', 'aquarium')
      union all
      select 'aquarium_died', 'aquarium', f.fed_until, f.user_id, null,
             jsonb_build_object('word', f.word, 'level', f.level, 'feeds', f.feeds)
      from public.aquarium_fish f
      where f.fed_until >= v_since and f.fed_until <= now() and v_type in ('all', 'aquarium')
      union all
      select 'aquarium_add', 'aquarium', a.added_at, a.user_id, null,
             jsonb_build_object('word', s.name_en, 'creature', true)
      from public.aquarium_species a
      join public.species s on s.id = a.species_id
      where a.added_at >= v_since and v_type in ('all', 'aquarium')
      union all
      -- passes
      select 'pass_ask', 'pass', r.requested_at, r.user_id, null, jsonb_build_object('status', r.status)
      from public.fishing_pass_requests r
      where r.requested_at >= v_since and v_type in ('all', 'pass')
      union all
      select 'pass_given', 'pass', ps.given_at, ps.user_id, ps.given_by, jsonb_build_object('until', ps.until)
      from public.fishing_passes ps
      where ps.given_at >= v_since and v_type in ('all', 'pass')
    ), named as (
      select ev.*, p1.username as username, p2.username as other
      from ev
      join public.profiles p1 on p1.id = ev.u1
      left join public.profiles p2 on p2.id = ev.u2
      where v_q is null or p1.username like '%' || v_q || '%' or coalesce(p2.username, '') like '%' || v_q || '%'
    )
    select jsonb_build_object(
      'total', (select count(*) from named),
      'since', v_since,
      'counts', (select coalesce(jsonb_object_agg(type, n), '{}'::jsonb) from (select type, count(*) as n from named group by type) k),
      'list', coalesce((
        select jsonb_agg(jsonb_build_object('type', x.type, 'group', x.grp, 'at', x.at,
                                            'username', x.username, 'other', x.other, 'd', x.d) order by x.at desc, x.type)
        from (select * from named order by at desc, type limit v_limit offset v_offset) x
      ), '[]'::jsonb)
    )
  );
end;
$$;
revoke all on function public.admin_fishing_activity(text, text, int, int, int) from public, anon;
grant execute on function public.admin_fishing_activity(text, text, int, int, int) to authenticated;

-- =====================================================================
-- 0023: Kanji Fishing — new rules (owner, Dec 2026)
-- =====================================================================
-- Replaces the first version's rules (0022), keeping all its data:
--
-- - A round costs 10 credits from the spendable balance (taken at Start;
--   lifetime credits and levels never go down). No credits are given back.
-- - Random kanji from every level N5–N1. Each fish has a random weight by
--   level (N5 0.5–2 kg, N4 1–4, N3 2–7, N2 4–12, N1 8–25); golden fish weigh
--   double. A wrong fish costs 3 seconds of the round.
-- - Caught fish go to the player's fish storage for good (fishing_catches).
-- - Top Fisherman: total kg caught this Japan week (from Monday); "show me"
--   off = not shown to others. Usernames only.
-- - Who can play: admins always; others from level 5, once an admin approves
--   their request — or everyone from level 5 when Auto-approve is on
--   (Admin → Kanji Fishing).
-- - The 0022 functions (free rounds that gave credits) are switched off.
--
-- Safe to run more than once. Changes no existing data.

alter table public.platform_settings add column if not exists fishing_auto_approve boolean not null default false;
alter table public.platform_settings add column if not exists fishing_min_level int not null default 5;
alter table public.platform_settings add column if not exists fishing_cost int not null default 10;

-- rounds of the new rules have level 'ALL' and a total weight
alter table public.fishing_games drop constraint if exists fishing_games_level_check;
alter table public.fishing_games add constraint fishing_games_level_check check (level in ('N5', 'N4', 'ALL'));
alter table public.fishing_games add column if not exists total_kg numeric(7, 1);
alter table public.fishing_games add column if not exists cost int;

create table if not exists public.fishing_access (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  status text not null check (status in ('pending', 'approved', 'declined')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null
);
alter table public.fishing_access enable row level security;
revoke all on public.fishing_access from anon, authenticated;

-- the fish storage
create table if not exists public.fishing_catches (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  game_id uuid references public.fishing_games (id) on delete set null,
  question_id text,
  word text not null,
  reading text not null,
  level text not null check (level in ('N5', 'N4', 'N3', 'N2', 'N1')),
  kg numeric(5, 1) not null check (kg > 0),
  golden boolean not null default false,
  caught_at timestamptz not null default now()
);
create index if not exists fishing_catches_user on public.fishing_catches (user_id, caught_at desc);
create index if not exists fishing_catches_time on public.fishing_catches (caught_at);
alter table public.fishing_catches enable row level security;
revoke all on public.fishing_catches from anon, authenticated;

-- the first version gave free rounds with credits: switched off (data kept)
revoke all on function public.start_fishing(text) from authenticated;
revoke all on function public.finish_fishing(uuid, jsonb) from authenticated;
revoke all on function public.fishing_overview(text) from authenticated;

-- ---------------------------------------------------------------------
-- Helpers (internal)
-- ---------------------------------------------------------------------

-- 'admin' / 'open' (Auto-approve) / 'approved' can play; 'locked' (below
-- the level), 'none', 'pending', 'declined' can't.
create or replace function public._fishing_access(p_user uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_p public.profiles;
  v_s public.platform_settings;
  v_level int;
  v_status text;
begin
  select * into v_p from public.profiles where id = p_user and status = 'active';
  if not found then
    return 'locked';
  end if;
  if v_p.role = 'admin' then
    return 'admin';
  end if;
  select * into v_s from public.platform_settings limit 1;
  v_level := (public.growth_for_user(p_user, (select lifetime from public.credit_totals(p_user))) ->> 'level')::int;
  if v_level < coalesce(v_s.fishing_min_level, 5) then
    return 'locked';
  end if;
  if coalesce(v_s.fishing_auto_approve, false) then
    return 'open';
  end if;
  select status into v_status from public.fishing_access where user_id = p_user;
  return coalesce(v_status, 'none');
end;
$$;

-- Weight of a fish of this level (kg, one decimal); golden = double.
create or replace function public._fishing_kg(p_level text, p_golden boolean)
returns numeric
language sql
volatile
set search_path = ''
as $$
  select round(((r.lo + random() * (r.hi - r.lo)) * case when p_golden then 2 else 1 end)::numeric, 1)
  from (values ('N5', 0.5, 2.0), ('N4', 1.0, 4.0), ('N3', 2.0, 7.0), ('N2', 4.0, 12.0), ('N1', 8.0, 25.0)) as r (lvl, lo, hi)
  where r.lvl = p_level;
$$;

-- This Japan week's total kg per person, ranked; "show me" off left out
-- except for p_me (so the numbers match the list they see).
create or replace function public._fishing_kg_board(p_me uuid)
returns table (user_id uuid, kg numeric, fish int, rank int)
language sql
stable
security definer
set search_path = ''
as $$
  with t as (
    select c.user_id, sum(c.kg) as kg, count(*)::int as fish, max(c.caught_at) as last_at
    from public.fishing_catches c
    join public.profiles p on p.id = c.user_id and p.status = 'active' and (p.show_in_community or p.id = p_me)
    where c.caught_at >= public._fishing_week_start()
    group by c.user_id
  )
  select t.user_id, t.kg, t.fish, (rank() over (order by t.kg desc, t.last_at))::int from t;
$$;

revoke all on function public._fishing_access(uuid) from public, anon, authenticated;
revoke all on function public._fishing_kg(text, boolean) from public, anon, authenticated;
revoke all on function public._fishing_kg_board(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- The start screen: access, level, cost, balance, my storage, this week, top 10
-- ---------------------------------------------------------------------
create or replace function public.fishing_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_s public.platform_settings;
begin
  select * into v_s from public.platform_settings limit 1;
  return jsonb_build_object(
    'access', public._fishing_access(v_me),
    'level', (public.growth_for_user(v_me, (select lifetime from public.credit_totals(v_me))) ->> 'level')::int,
    'min_level', coalesce(v_s.fishing_min_level, 5),
    'cost', coalesce(v_s.fishing_cost, 10),
    'balance', (select spendable from public.credit_totals(v_me)),
    'storage', (select jsonb_build_object('fish', count(*), 'kg', coalesce(sum(kg), 0)) from public.fishing_catches where user_id = v_me),
    'week_kg', coalesce((select b.kg from public._fishing_kg_board(v_me) b where b.user_id = v_me), 0),
    'rank', (select b.rank from public._fishing_kg_board(v_me) b where b.user_id = v_me),
    'top', coalesce((
      select jsonb_agg(jsonb_build_object('username', t.username, 'country_code', t.country_code, 'kg', t.kg, 'fish', t.fish,
                                          'rank', t.rank, 'me', t.user_id = v_me) order by t.rank, t.username)
      from (
        select b.user_id, b.kg, b.fish, b.rank, p.username, p.country_code
        from public._fishing_kg_board(v_me) b join public.profiles p on p.id = b.user_id
        order by b.rank, p.username
        limit 10
      ) t
    ), '[]'::jsonb)
  );
end;
$$;

-- "Request access" (level 5+). Returns the new access state.
create or replace function public.request_fishing_access()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_a text := public._fishing_access(v_me);
begin
  if v_a = 'locked' then
    raise exception 'fishing_locked';
  end if;
  if v_a in ('admin', 'open', 'approved') then
    return v_a;
  end if;
  insert into public.fishing_access (user_id, status) values (v_me, 'pending')
  on conflict (user_id) do update set status = 'pending', requested_at = now(), decided_at = null, decided_by = null;
  return 'pending';
end;
$$;

-- ---------------------------------------------------------------------
-- A round: pay, play, store the catch
-- ---------------------------------------------------------------------
create or replace function public.start_fishing_round()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_a text := public._fishing_access(v_me);
  v_cost int := coalesce((select fishing_cost from public.platform_settings limit 1), 10);
  v_words jsonb;
  v_id uuid;
begin
  if v_a = 'locked' then
    raise exception 'fishing_locked';
  end if;
  if v_a not in ('admin', 'open', 'approved') then
    raise exception 'fishing_no_access';
  end if;
  if (select spendable from public.credit_totals(v_me)) < v_cost then
    raise exception 'fishing_not_enough_credits';
  end if;
  -- 40 random words; then, separately, about 1 in 8 golden. (Written in steps on purpose: in one
  -- query Postgres reuses the shuffle's random() for "random() < 0.12", and nearly every fish
  -- came out golden.)
  with picked as materialized (
    select id, prompt, correct_answer, wrong_answers, level
    from public.questions
    where category = 'kanji' and question_type = 'reading' and is_active and level in ('N5', 'N4', 'N3', 'N2', 'N1')
    order by random()
    limit 40
  ), gold as materialized (
    select p.*, (random() * 100 < 12) as golden from picked p
  ), q as materialized (
    select g.*, public._fishing_kg(g.level, g.golden) as kg from gold g
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', q.id, 'word', q.prompt, 'answer', q.correct_answer, 'near', to_jsonb(q.wrong_answers),
           'level', q.level, 'golden', q.golden, 'kg', q.kg)), '[]'::jsonb)
    into v_words
  from q;
  if jsonb_array_length(v_words) < 5 then
    raise exception 'no_questions_available';
  end if;
  insert into public.fishing_games (user_id, level, words, cost)
  values (v_me, 'ALL', (select jsonb_agg(jsonb_build_object('id', w ->> 'id', 'golden', (w ->> 'golden')::boolean,
                                                           'kg', (w ->> 'kg')::numeric, 'level', w ->> 'level'))
                        from jsonb_array_elements(v_words) w), v_cost)
  returning id into v_id;
  if v_cost > 0 then
    insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
    values (v_me, -v_cost, 0, 'game', 'Kanji Fishing round', 'fishing:' || v_id, 'fishing-cost:' || v_id);
  end if;
  return jsonb_build_object(
    'game', v_id,
    'cost', v_cost,
    'balance', (select spendable from public.credit_totals(v_me)),
    'words', v_words,
    'pool', coalesce((
      select jsonb_agg(r.correct_answer) from (
        select distinct correct_answer from public.questions
        where category = 'kanji' and question_type = 'reading' and is_active
        order by correct_answer limit 600
      ) r
    ), '[]'::jsonb)
  );
end;
$$;

-- Finish: events in order {"q": question id, "r": "c" | "m" | "w"}. Each
-- word counts once; a wrong fish takes 3 s off the 60-second round, so the
-- round may end early — but never before (60 − 3 × wrong − 10) seconds.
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
  v_wrong := (select count(*) from jsonb_array_elements(p_events) e where e ->> 'r' = 'w');
  v_secs := extract(epoch from now() - v_g.started_at);
  if v_secs < greatest(60 - 3 * v_wrong, 0) - 10 then
    raise exception 'fishing_too_early';
  end if;
  v_prev_max := (select max(kg) from public.fishing_catches where user_id = v_me);

  for v_e in select value from jsonb_array_elements(p_events) loop
    v_q := v_e ->> 'q';
    v_r := v_e ->> 'r';
    if v_r = 'w' then
      v_combo := 0;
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
    'caught', v_caught, 'missed', v_missed, 'wrong', v_wrong, 'best_combo', v_best_combo, 'kg', v_kg,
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

-- My fish storage: totals, per level, heaviest, and the fish (newest first).
create or replace function public.my_fish_storage(p_limit int default 100, p_offset int default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  return jsonb_build_object(
    'fish', (select count(*) from public.fishing_catches where user_id = v_me),
    'kg', (select coalesce(sum(kg), 0) from public.fishing_catches where user_id = v_me),
    'levels', coalesce((
      select jsonb_agg(jsonb_build_object('level', l.level, 'fish', l.n, 'kg', l.kg) order by l.level desc)
      from (select level, count(*)::int as n, sum(kg) as kg from public.fishing_catches where user_id = v_me group by level) l
    ), '[]'::jsonb),
    'heaviest', (
      select jsonb_build_object('word', c.word, 'reading', c.reading, 'level', c.level, 'kg', c.kg, 'golden', c.golden, 'at', c.caught_at)
      from public.fishing_catches c where c.user_id = v_me order by c.kg desc, c.id limit 1
    ),
    'list', coalesce((
      select jsonb_agg(jsonb_build_object('word', c.word, 'reading', c.reading, 'level', c.level, 'kg', c.kg,
                                          'golden', c.golden, 'at', c.caught_at) order by c.caught_at desc, c.id desc)
      from (
        select * from public.fishing_catches where user_id = v_me
        order by caught_at desc, id desc
        limit least(greatest(coalesce(p_limit, 100), 1), 500) offset greatest(coalesce(p_offset, 0), 0)
      ) c
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Admin → Kanji Fishing: Auto-approve, requests, players
-- ---------------------------------------------------------------------
create or replace function public.admin_fishing_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_s public.platform_settings;
begin
  perform public.require_admin();
  select * into v_s from public.platform_settings limit 1;
  return jsonb_build_object(
    'auto_approve', coalesce(v_s.fishing_auto_approve, false),
    'min_level', coalesce(v_s.fishing_min_level, 5),
    'cost', coalesce(v_s.fishing_cost, 10),
    'people', coalesce((
      select jsonb_agg(jsonb_build_object(
        'username', p.username, 'name', btrim(p.first_name || ' ' || p.last_name), 'role', p.role, 'status', a.status,
        'level', (public.growth_for_user(p.id, (select lifetime from public.credit_totals(p.id))) ->> 'level')::int,
        'requested_at', a.requested_at, 'decided_at', a.decided_at,
        'fish', (select count(*) from public.fishing_catches c where c.user_id = p.id),
        'kg', (select coalesce(sum(kg), 0) from public.fishing_catches c where c.user_id = p.id))
        order by (a.status = 'pending') desc, a.requested_at desc)
      from public.fishing_access a join public.profiles p on p.id = a.user_id
    ), '[]'::jsonb),
    'week', (select jsonb_build_object('rounds', count(*), 'kg', coalesce(sum(total_kg), 0))
             from public.fishing_games where level = 'ALL' and started_at >= public._fishing_week_start())
  );
end;
$$;

create or replace function public.admin_set_fishing_auto_approve(p_on boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  update public.platform_settings set fishing_auto_approve = coalesce(p_on, false), updated_at = now(), updated_by = auth.uid();
  perform public.log_admin_action('fishing_auto_approve', null, null, jsonb_build_object('on', coalesce(p_on, false)));
end;
$$;

-- Approve / decline a request, or take access away again (approve = false).
create or replace function public.admin_decide_fishing(p_username text, p_approve boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_user uuid := (select id from public.profiles where username = lower(btrim(coalesce(p_username, ''))));
begin
  if v_user is null then
    raise exception 'user_not_found';
  end if;
  insert into public.fishing_access (user_id, status, decided_at, decided_by)
  values (v_user, case when p_approve then 'approved' else 'declined' end, now(), v_admin)
  on conflict (user_id) do update
    set status = excluded.status, decided_at = now(), decided_by = v_admin;
  perform public.log_admin_action(case when p_approve then 'fishing_approved' else 'fishing_declined' end, v_user, null, '{}'::jsonb);
end;
$$;

revoke all on function public.fishing_status() from public, anon;
revoke all on function public.request_fishing_access() from public, anon;
revoke all on function public.start_fishing_round() from public, anon;
revoke all on function public.finish_fishing_round(uuid, jsonb) from public, anon;
revoke all on function public.my_fish_storage(int, int) from public, anon;
revoke all on function public.admin_fishing_overview() from public, anon;
revoke all on function public.admin_set_fishing_auto_approve(boolean) from public, anon;
revoke all on function public.admin_decide_fishing(text, boolean) from public, anon;
grant execute on function
  public.fishing_status(), public.request_fishing_access(), public.start_fishing_round(),
  public.finish_fishing_round(uuid, jsonb), public.my_fish_storage(int, int), public.admin_fishing_overview(),
  public.admin_set_fishing_auto_approve(boolean), public.admin_decide_fishing(text, boolean)
to authenticated;

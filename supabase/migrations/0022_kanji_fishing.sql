-- =====================================================================
-- 0022: Kanji Fishing game (owner, Dec 2026)
-- =====================================================================
-- A 60-second game: a kanji word is shown, many fish swim by carrying
-- readings; tap the fish with the right reading. If the right fish swims
-- away, the word is lost. Golden fish are worth 3×. Levels N5 and N4, words
-- from the kanji "reading" questions (their near-miss readings swim too).
--
-- Owner's choices: 1 credit per fish caught, at most 10 credits a Japan day
-- from fishing (they count toward levels); a weekly top 10 per level (Japan
-- week from Monday); fish carry readings.
--
-- Scores are worked out here, not in the browser: the game stores the words
-- it served (and which are golden); finishing sends what happened to each
-- word in order (caught / got away / wrong tap) and is only accepted 50+
-- seconds after the start. Students who turned off "show me" don't appear
-- in the top 10 (they still see their own rank). Usernames only.
--
-- Safe to run more than once. Changes no existing data (the credit kinds
-- list gets one more value, 'game').

alter table public.credit_transactions drop constraint if exists credit_transactions_kind_check;
alter table public.credit_transactions add constraint credit_transactions_kind_check check (kind in (
  'quiz_correct', 'quiz_wrong', 'quiz_skip', 'quiz_timeout',
  'daily_login', 'admin_add', 'admin_deduct', 'game'
));

create table if not exists public.fishing_games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  level text not null check (level in ('N5', 'N4')),
  -- the words served: [{"id": question id, "golden": bool}]
  words jsonb not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  score int,
  caught int,
  missed int,
  wrong int,
  best_combo int,
  credits int
);
create index if not exists fishing_games_user on public.fishing_games (user_id, started_at desc);
create index if not exists fishing_games_week on public.fishing_games (level, finished_at) where finished_at is not null;
alter table public.fishing_games enable row level security;
revoke all on public.fishing_games from anon, authenticated;

-- Start of this Japan week (Monday 00:00 in Tokyo).
create or replace function public._fishing_week_start()
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select date_trunc('week', now() at time zone 'Asia/Tokyo') at time zone 'Asia/Tokyo';
$$;

-- Fishing credits this person got today (Japan day).
create or replace function public._fishing_credits_today(p_user uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(spendable_delta), 0)::int
  from public.credit_transactions
  where user_id = p_user and kind = 'game' and source like 'fishing:%'
    and created_at >= (public.tokyo_today()::timestamp at time zone 'Asia/Tokyo');
$$;

-- This week's best score per person for a level, ranked (1 = best; ties: who
-- got there first). People who turned off "show me" are left out, except the
-- person asking (p_me), so the numbers match the list they see.
create or replace function public._fishing_week_board(p_level text, p_me uuid)
returns table (user_id uuid, score int, at timestamptz, rank int)
language sql
stable
security definer
set search_path = ''
as $$
  with best as (
    select distinct on (g.user_id) g.user_id, g.score, g.finished_at
    from public.fishing_games g
    join public.profiles p on p.id = g.user_id and p.status = 'active' and (p.show_in_community or p.id = p_me)
    where g.level = p_level and g.finished_at >= public._fishing_week_start() and g.score is not null
    order by g.user_id, g.score desc, g.finished_at
  )
  select b.user_id, b.score, b.finished_at, (rank() over (order by b.score desc, b.finished_at))::int
  from best b;
$$;

revoke all on function public._fishing_week_start() from public, anon, authenticated;
revoke all on function public._fishing_credits_today(uuid) from public, anon, authenticated;
revoke all on function public._fishing_week_board(text, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Start a game: 40 random words of the level (about 1 in 7 golden) and a
-- pool of other readings for the extra fish.
-- ---------------------------------------------------------------------
create or replace function public.start_fishing(p_level text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  v_words jsonb;
  v_id uuid;
begin
  if p_level is null or p_level not in ('N5', 'N4') then
    raise exception 'invalid_request';
  end if;
  -- an unfinished earlier game (closed page, reload) simply stays unscored
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', q.id, 'word', q.prompt, 'answer', q.correct_answer,
           'near', to_jsonb(q.wrong_answers), 'golden', random() < 0.15)), '[]'::jsonb)
    into v_words
  from (
    select id, prompt, correct_answer, wrong_answers
    from public.questions
    where level = p_level and category = 'kanji' and question_type = 'reading' and is_active
    order by random()
    limit 40
  ) q;
  if jsonb_array_length(v_words) < 5 then
    raise exception 'no_questions_available';
  end if;
  insert into public.fishing_games (user_id, level, words)
  values (v_me, p_level, (select jsonb_agg(jsonb_build_object('id', w ->> 'id', 'golden', (w ->> 'golden')::boolean))
                          from jsonb_array_elements(v_words) w))
  returning id into v_id;
  return jsonb_build_object(
    'game', v_id,
    'level', p_level,
    'words', v_words,
    'pool', coalesce((
      select jsonb_agg(r.correct_answer) from (
        select distinct correct_answer from public.questions
        where level = p_level and category = 'kanji' and question_type = 'reading' and is_active
        order by correct_answer limit 400
      ) r
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------------
-- Finish a game. p_events, in order: {"q": question id, "r": "c" (caught) |
-- "m" (got away) | "w" (wrong tap)}. Each word counts once. Points: 10 per
-- fish + 2 per fish already in the combo (up to +10), ×3 for golden fish.
-- ---------------------------------------------------------------------
create or replace function public.finish_fishing(p_game uuid, p_events jsonb)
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
  v_golden boolean;
  v_seen text[] := '{}';
  v_score int := 0;
  v_caught int := 0;
  v_missed int := 0;
  v_wrong int := 0;
  v_combo int := 0;
  v_best_combo int := 0;
  v_pts int;
  v_today int;
  v_credits int;
  v_prev_best int;
  v_rank int;
begin
  select * into v_g from public.fishing_games where id = p_game and user_id = v_me for update;
  if not found then
    raise exception 'fishing_not_found';
  end if;
  if v_g.finished_at is not null then
    raise exception 'fishing_finished';
  end if;
  if now() - v_g.started_at < interval '50 seconds' then
    raise exception 'fishing_too_early';
  end if;
  if p_events is null or jsonb_typeof(p_events) <> 'array' or jsonb_array_length(p_events) > 300 then
    raise exception 'invalid_request';
  end if;

  for v_e in select value from jsonb_array_elements(p_events) loop
    v_q := v_e ->> 'q';
    v_r := v_e ->> 'r';
    if v_r = 'w' then
      v_wrong := v_wrong + 1;
      v_combo := 0;
      continue;
    end if;
    if v_r not in ('c', 'm') or v_q = any (v_seen) then
      continue;
    end if;
    select (w ->> 'golden')::boolean into v_golden from jsonb_array_elements(v_g.words) w where w ->> 'id' = v_q;
    if not found then
      continue; -- not a word of this game
    end if;
    v_seen := v_seen || v_q;
    if v_r = 'c' then
      v_caught := v_caught + 1;
      v_combo := v_combo + 1;
      v_best_combo := greatest(v_best_combo, v_combo);
      v_pts := 10 + 2 * least(v_combo - 1, 5);
      if v_golden then
        v_pts := v_pts * 3;
      end if;
      v_score := v_score + v_pts;
    else
      v_missed := v_missed + 1;
      v_combo := 0;
    end if;
  end loop;

  v_prev_best := (select max(score) from public.fishing_games
                  where user_id = v_me and level = v_g.level and finished_at is not null);
  v_today := public._fishing_credits_today(v_me);
  v_credits := greatest(0, least(v_caught, 10 - v_today));
  update public.fishing_games
  set finished_at = now(), score = v_score, caught = v_caught, missed = v_missed, wrong = v_wrong,
      best_combo = v_best_combo, credits = v_credits
  where id = p_game;
  if v_credits > 0 then
    insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
    values (v_me, v_credits, v_credits, 'game', 'Kanji Fishing', 'fishing:' || p_game, 'fishing:' || p_game)
    on conflict (idempotency_key) do nothing;
  end if;
  select b.rank into v_rank from public._fishing_week_board(v_g.level, v_me) b where b.user_id = v_me;

  return jsonb_build_object(
    'score', v_score, 'caught', v_caught, 'missed', v_missed, 'wrong', v_wrong, 'best_combo', v_best_combo,
    'credits', v_credits, 'credits_today', v_today + v_credits, 'credits_cap', 10,
    'previous_best', v_prev_best, 'new_best', v_prev_best is null or v_score > v_prev_best,
    'rank', v_rank
  );
end;
$$;

-- ---------------------------------------------------------------------
-- The lobby: my best, my rank this week, today's credits, this week's top 10.
-- ---------------------------------------------------------------------
create or replace function public.fishing_overview(p_level text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  if p_level is null or p_level not in ('N5', 'N4') then
    raise exception 'invalid_request';
  end if;
  return jsonb_build_object(
    'level', p_level,
    'best', (select max(score) from public.fishing_games where user_id = v_me and level = p_level and finished_at is not null),
    'week_best', (select b.score from public._fishing_week_board(p_level, v_me) b where b.user_id = v_me),
    'rank', (select b.rank from public._fishing_week_board(p_level, v_me) b where b.user_id = v_me),
    'credits_today', public._fishing_credits_today(v_me),
    'credits_cap', 10,
    'top', coalesce((
      select jsonb_agg(jsonb_build_object('username', t.username, 'country_code', t.country_code,
                                          'score', t.score, 'rank', t.rank, 'me', t.user_id = v_me)
                       order by t.rank, t.username)
      from (
        select b.user_id, b.score, b.rank, p.username, p.country_code
        from public._fishing_week_board(p_level, v_me) b
        join public.profiles p on p.id = b.user_id
        order by b.rank, p.username
        limit 10
      ) t
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.start_fishing(text) from public, anon;
revoke all on function public.finish_fishing(uuid, jsonb) from public, anon;
revoke all on function public.fishing_overview(text) from public, anon;
grant execute on function public.start_fishing(text), public.finish_fishing(uuid, jsonb), public.fishing_overview(text)
to authenticated;

-- =====================================================================
-- Gakuzen — initial database schema (Phase 2–6 foundation)
--
-- HOW TO RUN: Supabase dashboard → SQL Editor → New query → paste this
-- whole file → Run. Run it ONCE, on a project that doesn't have these
-- tables yet. Then run 0002_question_bank.sql the same way.
--
-- Design rules (see docs/DATABASE_STRUCTURE.md for the plain-English
-- version):
--  * Students never write to tables directly. Every write goes through a
--    function below that checks who is calling (auth.uid()) and whether
--    they're allowed. Row Level Security (RLS) is on for every table.
--  * Quiz answers are checked on the server. The browser never sees the
--    correct answer of a question before it has been answered.
--  * Credit balances are never stored as a number that can drift; they
--    are always the SUM of the credit_transactions rows.
--  * Questions are never hard-deleted, so quiz history and Study
--    Notebook entries keep working after question updates.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. PROFILES
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{1,60}$'),
  first_name text not null default '',
  last_name text not null default '',
  role text not null default 'student' check (role in ('student', 'admin')),
  status text not null default 'active' check (status in ('active', 'suspended')),
  suspended_reason text,
  suspended_at timestamptz,
  -- Whether the student appears in Live Activity and the Leaderboard.
  -- Default (true) is an OPEN DECISION — see docs/PROJECT_DECISIONS.md.
  show_in_community boolean not null default true,
  preferred_language text not null default 'en' check (preferred_language in ('en', 'ne')),
  created_at timestamptz not null default now()
);

-- Same rules as src/lib/username.ts: lowercase, accents stripped,
-- letters/digits only, first_last. A missing part is left out.
create function public.username_base(p_first text, p_last text)
returns text
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    nullif(
      array_to_string(
        array_remove(array[
          regexp_replace(lower(normalize(coalesce(p_first, ''), NFD)), '[^a-z0-9]', '', 'g'),
          regexp_replace(lower(normalize(coalesce(p_last, ''), NFD)), '[^a-z0-9]', '', 'g')
        ], ''),
        '_'
      ),
      ''
    ),
    'student'
  );
$$;

-- Smallest free username: base, base1, base2, ... The advisory lock makes
-- two simultaneous registrations with the same name wait for each other;
-- the UNIQUE constraint on profiles.username is the final safety net.
create function public.generate_username(p_first text, p_last text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_base text := left(public.username_base(p_first, p_last), 50);
  v_candidate text := v_base;
  v_n int := 0;
begin
  perform pg_advisory_xact_lock(hashtext('username:' || v_base));
  while exists (select 1 from public.profiles where username = v_candidate) loop
    v_n := v_n + 1;
    v_candidate := v_base || v_n::text;
  end loop;
  return v_candidate;
end;
$$;

-- Creates the profile automatically when Supabase Auth creates a user.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_first text := coalesce(new.raw_user_meta_data ->> 'first_name', '');
  v_last text := coalesce(new.raw_user_meta_data ->> 'last_name', '');
begin
  insert into public.profiles (id, username, first_name, last_name)
  values (new.id, public.generate_username(v_first, v_last), left(v_first, 100), left(v_last, 100));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- 2. QUESTIONS (the question bank)
-- ---------------------------------------------------------------------
create table public.questions (
  -- Stable ID from the question source (e.g. N5-K-001). Never reused.
  id text primary key check (id ~ '^[A-Za-z0-9_-]{1,40}$'),
  section text not null default 'jlpt' check (section in ('jlpt', 'driving', 'daily_life')),
  level text check (level in ('N1', 'N2', 'N3', 'N4', 'N5')),
  category text not null check (category in ('kanji', 'vocabulary')),
  -- How the question is asked. 'reading' = choose the hiragana reading,
  -- 'meaning' = choose the English meaning. New formats can be added.
  question_type text not null check (question_type in ('reading', 'meaning')),
  prompt text not null check (length(prompt) between 1 and 500),
  correct_answer text not null check (length(correct_answer) between 1 and 300),
  wrong_answers text[] not null check (cardinality(wrong_answers) between 1 and 5),
  explanation_en text,
  explanation_ne text,
  -- Questions removed from the source are deactivated, never deleted.
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index questions_pick_idx on public.questions (section, level, category) where is_active;

-- ---------------------------------------------------------------------
-- 3. SETTINGS (all editable from the admin panel)
-- ---------------------------------------------------------------------
create table public.quiz_settings (
  scope text primary key check (scope in ('N1', 'N2', 'N3', 'N4', 'N5', 'ALL')),
  question_count int not null check (question_count between 1 and 100),
  seconds_per_question int not null check (seconds_per_question between 3 and 600),
  updated_at timestamptz not null default now(),
  updated_by uuid
);

-- Penalties are stored as positive numbers (5 means "minus 5").
create table public.credit_rules (
  level text primary key check (level in ('N1', 'N2', 'N3', 'N4', 'N5')),
  correct_reward int not null check (correct_reward between 0 and 10000),
  wrong_penalty int not null check (wrong_penalty between 0 and 10000),
  skip_penalty int not null check (skip_penalty between 0 and 10000),
  -- Confirmed rule: skipping costs less than a wrong answer.
  constraint skip_lighter_than_wrong check (skip_penalty < wrong_penalty or (skip_penalty = 0 and wrong_penalty = 0)),
  updated_at timestamptz not null default now(),
  updated_by uuid
);

-- Single-row table for platform-wide settings.
create table public.platform_settings (
  id boolean primary key default true check (id),
  daily_login_bonus int not null default 5 check (daily_login_bonus between 0 and 10000),
  -- Placeholder flags shown as warnings in the admin panel until the
  -- owner confirms the real values.
  credit_values_confirmed boolean not null default false,
  growth_levels_confirmed boolean not null default false,
  question_source_url text,
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table public.growth_levels (
  level int primary key check (level between 1 and 200),
  name text not null check (length(name) between 1 and 60),
  min_lifetime_credits int not null check (min_lifetime_credits >= 0)
);

-- ---------------------------------------------------------------------
-- 4. QUIZZES
-- ---------------------------------------------------------------------
create table public.quiz_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  section text not null default 'jlpt',
  -- 'standard' = a normal quiz; 'notebook' = practice from the Study
  -- Notebook (no credits, not shown in activity/leaderboard).
  mode text not null default 'standard' check (mode in ('standard', 'notebook')),
  scope text not null check (scope in ('N1', 'N2', 'N3', 'N4', 'N5', 'ALL')),
  category text not null check (category in ('kanji', 'vocabulary', 'mixed')),
  question_count int not null,
  seconds_per_question int not null,
  status text not null default 'in_progress' check (status in ('in_progress', 'completed', 'abandoned')),
  correct_count int not null default 0,
  wrong_count int not null default 0,
  skipped_count int not null default 0,
  timeout_count int not null default 0,
  credits_change int not null default 0,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);
create index quiz_sessions_user_idx on public.quiz_sessions (user_id, started_at desc);
create index quiz_sessions_completed_idx on public.quiz_sessions (completed_at desc) where status = 'completed';

-- One row per question in a quiz. The question text, options and answer
-- are COPIED here so history stays correct even if the question changes.
create table public.quiz_answers (
  session_id uuid not null references public.quiz_sessions (id) on delete cascade,
  position int not null check (position >= 1),
  question_id text not null references public.questions (id) on update cascade,
  level text,
  category text not null,
  question_type text not null,
  prompt text not null,
  options text[] not null,
  correct_index int not null,
  explanation_en text,
  explanation_ne text,
  shown_at timestamptz,
  answered_at timestamptz,
  outcome text check (outcome in ('correct', 'wrong', 'skipped', 'timeout')),
  selected_index int,
  credit_change int not null default 0,
  primary key (session_id, position)
);

-- ---------------------------------------------------------------------
-- 5. STUDY NOTEBOOK
-- ---------------------------------------------------------------------
create table public.notebook_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  question_id text not null references public.questions (id) on update cascade,
  level text,
  category text not null,
  question_type text not null,
  prompt text not null,
  correct_answer text not null,
  explanation_en text,
  explanation_ne text,
  reason text not null check (reason in ('missed', 'saved')),
  created_at timestamptz not null default now(),
  unique (user_id, question_id)
);

-- ---------------------------------------------------------------------
-- 6. CREDITS
-- ---------------------------------------------------------------------
create table public.credit_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  -- Change to the spendable balance (can be negative).
  spendable_delta int not null,
  -- Change to lifetime growth credits (never negative from normal use:
  -- spending or penalties do not lower growth).
  lifetime_delta int not null default 0,
  kind text not null check (kind in (
    'quiz_correct', 'quiz_wrong', 'quiz_skip', 'quiz_timeout',
    'daily_login', 'admin_add', 'admin_deduct'
  )),
  reason text,
  source text,
  admin_id uuid references public.profiles (id) on delete set null,
  -- Prevents the same reward/penalty being applied twice.
  idempotency_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz
);
create index credit_transactions_user_idx on public.credit_transactions (user_id, created_at desc);

-- One row per student per day they used the site (Asia/Tokyo date).
-- Used for the daily login bonus and the "daily active users" report.
create table public.daily_activity (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  primary key (user_id, day)
);
create index daily_activity_day_idx on public.daily_activity (day);

-- ---------------------------------------------------------------------
-- 7. ADMIN ACTIVITY LOG (kept even if the student is deleted)
-- ---------------------------------------------------------------------
create table public.admin_logs (
  id bigint generated always as identity primary key,
  admin_id uuid,
  admin_username text,
  action text not null,
  target_user_id uuid,
  target_username text,
  reason text,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index admin_logs_created_idx on public.admin_logs (created_at desc);

-- =====================================================================
-- HELPER FUNCTIONS
-- =====================================================================

create function public.tokyo_today()
returns date
language sql
stable
set search_path = ''
as $$ select (now() at time zone 'Asia/Tokyo')::date $$;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'active'
  );
$$;

-- Returns the caller's id, or raises if not logged in / suspended.
create function public.require_active_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
begin
  if v_uid is null then
    raise exception 'not_authenticated' using errcode = '28000';
  end if;
  select status into v_status from public.profiles where id = v_uid;
  if v_status is null then
    raise exception 'profile_missing' using errcode = 'P0002';
  end if;
  if v_status <> 'active' then
    raise exception 'account_suspended' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

create function public.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
begin
  if not public.is_admin() then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return v_uid;
end;
$$;

create function public.log_admin_action(
  p_action text, p_target uuid, p_reason text, p_details jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.admin_logs (admin_id, admin_username, action, target_user_id, target_username, reason, details)
  values (
    auth.uid(),
    (select username from public.profiles where id = auth.uid()),
    p_action,
    p_target,
    (select username from public.profiles where id = p_target),
    nullif(trim(coalesce(p_reason, '')), ''),
    coalesce(p_details, '{}'::jsonb)
  );
end;
$$;

-- Growth level for a lifetime-credit total, with progress to the next.
create function public.growth_for_credits(p_credits int)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with cur as (
    select level, name, min_lifetime_credits
    from public.growth_levels
    where min_lifetime_credits <= greatest(coalesce(p_credits, 0), 0)
    order by level desc
    limit 1
  ),
  nxt as (
    select g.level, g.name, g.min_lifetime_credits
    from public.growth_levels g, cur
    where g.level > cur.level
    order by g.level
    limit 1
  ),
  mx as (select max(level) as max_level from public.growth_levels)
  select jsonb_build_object(
    'level', coalesce((select level from cur), 1),
    'name', coalesce((select name from cur), 'Level 1'),
    'current_min', coalesce((select min_lifetime_credits from cur), 0),
    'next_level', (select level from nxt),
    'next_name', (select name from nxt),
    'next_min', (select min_lifetime_credits from nxt),
    'max_level', (select max_level from mx),
    'lifetime_credits', greatest(coalesce(p_credits, 0), 0)
  );
$$;

create function public.credit_totals(p_user uuid)
returns table (spendable int, lifetime int)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(sum(spendable_delta), 0)::int,
    greatest(coalesce(sum(lifetime_delta), 0), 0)::int
  from public.credit_transactions
  where user_id = p_user;
$$;

-- =====================================================================
-- QUIZ ENGINE
-- =====================================================================

-- Seconds of leeway for network delay before an answer counts as late.
create function public.quiz_grace_seconds()
returns int language sql immutable set search_path = '' as $$ select 2 $$;

-- Records the result of one question: outcome, credits, notebook,
-- counters, and completes the quiz after the last question.
-- Internal only (not callable from the browser).
create function public._record_outcome(
  p_session public.quiz_sessions,
  p_position int,
  p_outcome text,
  p_selected int
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.quiz_answers;
  v_rule public.credit_rules;
  v_credit int := 0;
  v_kind text;
  v_finished boolean;
begin
  select * into v_row from public.quiz_answers
  where session_id = p_session.id and position = p_position
  for update;

  if p_session.mode = 'standard' and v_row.level is not null then
    select * into v_rule from public.credit_rules where level = v_row.level;
    if found then
      v_credit := case p_outcome
        when 'correct' then v_rule.correct_reward
        when 'wrong' then -v_rule.wrong_penalty
        when 'skipped' then -v_rule.skip_penalty
        -- A time-out costs the same as a skip (open decision — see docs).
        when 'timeout' then -v_rule.skip_penalty
      end;
    end if;
  end if;

  update public.quiz_answers
  set outcome = p_outcome,
      selected_index = case when p_outcome in ('correct', 'wrong') then p_selected end,
      answered_at = now(),
      credit_change = v_credit
  where session_id = p_session.id and position = p_position;

  if v_credit <> 0 then
    v_kind := case p_outcome
      when 'correct' then 'quiz_correct' when 'wrong' then 'quiz_wrong'
      when 'skipped' then 'quiz_skip' else 'quiz_timeout' end;
    insert into public.credit_transactions
      (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
    values (
      p_session.user_id, v_credit, greatest(v_credit, 0), v_kind,
      'JLPT ' || coalesce(v_row.level, '') || ' question ' || v_row.question_id,
      'quiz:' || p_session.id,
      'quiz:' || p_session.id || ':' || p_position
    )
    on conflict (idempotency_key) do nothing;
  end if;

  -- Missed questions go to the Study Notebook automatically.
  if p_outcome <> 'correct' and p_session.mode = 'standard' then
    insert into public.notebook_entries
      (user_id, question_id, level, category, question_type, prompt, correct_answer, explanation_en, explanation_ne, reason)
    values (
      p_session.user_id, v_row.question_id, v_row.level, v_row.category, v_row.question_type,
      v_row.prompt, v_row.options[v_row.correct_index + 1], v_row.explanation_en, v_row.explanation_ne, 'missed'
    )
    on conflict (user_id, question_id) do nothing;
  end if;

  v_finished := not exists (
    select 1 from public.quiz_answers where session_id = p_session.id and outcome is null
  );

  update public.quiz_sessions
  set correct_count = correct_count + (p_outcome = 'correct')::int,
      wrong_count = wrong_count + (p_outcome = 'wrong')::int,
      skipped_count = skipped_count + (p_outcome = 'skipped')::int,
      timeout_count = timeout_count + (p_outcome = 'timeout')::int,
      credits_change = credits_change + v_credit,
      status = case when v_finished then 'completed' else status end,
      completed_at = case when v_finished then now() else completed_at end
  where id = p_session.id;

  return jsonb_build_object(
    'position', p_position,
    'outcome', p_outcome,
    'selected_index', case when p_outcome in ('correct', 'wrong') then p_selected end,
    'correct_index', v_row.correct_index,
    'explanation_en', v_row.explanation_en,
    'explanation_ne', v_row.explanation_ne,
    'credit_change', v_credit,
    'finished', v_finished
  );
end;
$$;

-- Starts a new quiz with the CURRENT admin settings for that level.
-- p_scope: N1..N5 or ALL. p_category: kanji, vocabulary or mixed.
create function public.start_quiz(p_scope text, p_category text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_settings public.quiz_settings;
  v_session uuid;
  v_inserted int;
  v_old public.quiz_sessions;
begin
  if p_scope not in ('N1', 'N2', 'N3', 'N4', 'N5', 'ALL') then
    raise exception 'invalid_scope';
  end if;
  if p_category not in ('kanji', 'vocabulary', 'mixed') then
    raise exception 'invalid_category';
  end if;

  select * into v_settings from public.quiz_settings where scope = p_scope;
  if not found then
    raise exception 'quiz_settings_missing';
  end if;

  -- Only one quiz at a time. Leaving a quiz while a question is on screen
  -- counts that question as timed out (so leaving can't dodge a penalty).
  for v_old in
    select * from public.quiz_sessions
    where user_id = v_uid and status = 'in_progress'
    for update
  loop
    perform public._abandon_session(v_old);
  end loop;

  insert into public.quiz_sessions (user_id, scope, category, question_count, seconds_per_question)
  values (v_uid, p_scope, p_category, v_settings.question_count, v_settings.seconds_per_question)
  returning id into v_session;

  insert into public.quiz_answers
    (session_id, position, question_id, level, category, question_type, prompt, options, correct_index, explanation_en, explanation_ne)
  select v_session, row_number() over (), q.id, q.level, q.category, q.question_type, q.prompt,
         sh.opts, array_position(sh.opts, q.correct_answer) - 1, q.explanation_en, q.explanation_ne
  from (
    select * from public.questions
    where is_active
      and section = 'jlpt'
      and (p_scope = 'ALL' or level = p_scope)
      and (p_category = 'mixed' or category = p_category)
    order by random()
    limit v_settings.question_count
  ) q
  cross join lateral (
    select array_agg(o order by random()) as opts
    from unnest(array[q.correct_answer] || q.wrong_answers) as o
  ) sh;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    raise exception 'no_questions_available';
  end if;

  update public.quiz_sessions set question_count = v_inserted where id = v_session;
  return v_session;
end;
$$;

-- Practice quiz built from the student's own Study Notebook.
create function public.start_notebook_quiz()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_settings public.quiz_settings;
  v_session uuid;
  v_inserted int;
  v_old public.quiz_sessions;
begin
  select * into v_settings from public.quiz_settings where scope = 'ALL';

  for v_old in
    select * from public.quiz_sessions
    where user_id = v_uid and status = 'in_progress'
    for update
  loop
    perform public._abandon_session(v_old);
  end loop;

  insert into public.quiz_sessions (user_id, mode, scope, category, question_count, seconds_per_question)
  values (v_uid, 'notebook', 'ALL', 'mixed', coalesce(v_settings.question_count, 10), coalesce(v_settings.seconds_per_question, 15))
  returning id into v_session;

  insert into public.quiz_answers
    (session_id, position, question_id, level, category, question_type, prompt, options, correct_index, explanation_en, explanation_ne)
  select v_session, row_number() over (), q.id, q.level, q.category, q.question_type, q.prompt,
         sh.opts, array_position(sh.opts, q.correct_answer) - 1, q.explanation_en, q.explanation_ne
  from (
    select q.* from public.notebook_entries n
    join public.questions q on q.id = n.question_id
    where n.user_id = v_uid and q.is_active
    order by random()
    limit coalesce(v_settings.question_count, 10)
  ) q
  cross join lateral (
    select array_agg(o order by random()) as opts
    from unnest(array[q.correct_answer] || q.wrong_answers) as o
  ) sh;

  get diagnostics v_inserted = row_count;
  if v_inserted = 0 then
    raise exception 'notebook_empty';
  end if;

  update public.quiz_sessions set question_count = v_inserted where id = v_session;
  return v_session;
end;
$$;

create function public._abandon_session(p_session public.quiz_sessions)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pos int;
begin
  select position into v_pos from public.quiz_answers
  where session_id = p_session.id and outcome is null and shown_at is not null
  order by position limit 1;
  if v_pos is not null then
    perform public._record_outcome(p_session, v_pos, 'timeout', null);
  end if;
  update public.quiz_sessions
  set status = 'abandoned'
  where id = p_session.id and status = 'in_progress';
end;
$$;

-- Public (browser-safe) view of a question: NO correct answer.
create function public._public_question(p_row public.quiz_answers)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select jsonb_build_object(
    'position', p_row.position,
    'question_id', p_row.question_id,
    'level', p_row.level,
    'category', p_row.category,
    'question_type', p_row.question_type,
    'prompt', p_row.prompt,
    'options', to_jsonb(p_row.options)
  );
$$;

-- Returns the question the student should see now, starting its timer
-- the first time it is shown. Reloading the page does NOT restart the
-- timer. If time already ran out, the question is recorded as a time-out
-- and returned together with its result.
create function public.quiz_current(p_session uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_s public.quiz_sessions;
  v_row public.quiz_answers;
  v_result jsonb;
  v_deadline timestamptz;
  v_session_json jsonb;
begin
  select * into v_s from public.quiz_sessions where id = p_session for update;
  if not found or v_s.user_id <> v_uid then
    raise exception 'quiz_not_found';
  end if;

  v_session_json := jsonb_build_object(
    'id', v_s.id, 'mode', v_s.mode, 'scope', v_s.scope, 'category', v_s.category,
    'question_count', v_s.question_count, 'seconds_per_question', v_s.seconds_per_question,
    'status', v_s.status
  );

  if v_s.status <> 'in_progress' then
    return jsonb_build_object('session', v_session_json, 'finished', true);
  end if;

  select * into v_row from public.quiz_answers
  where session_id = p_session and outcome is null
  order by position limit 1;

  if not found then
    -- Shouldn't happen (completion is recorded with the last answer).
    update public.quiz_sessions set status = 'completed', completed_at = now() where id = p_session;
    return jsonb_build_object('session', v_session_json, 'finished', true);
  end if;

  if v_row.shown_at is not null then
    v_deadline := v_row.shown_at + make_interval(secs => v_s.seconds_per_question + public.quiz_grace_seconds());
    if now() > v_deadline then
      v_result := public._record_outcome(v_s, v_row.position, 'timeout', null);
      return jsonb_build_object(
        'session', v_session_json,
        'question', public._public_question(v_row),
        'result', v_result,
        'finished', false
      );
    end if;
  else
    update public.quiz_answers set shown_at = now()
    where session_id = p_session and position = v_row.position
    returning * into v_row;
  end if;

  return jsonb_build_object(
    'session', v_session_json,
    'question', public._public_question(v_row),
    'remaining_ms', greatest(
      0,
      floor(extract(epoch from (v_row.shown_at + make_interval(secs => v_s.seconds_per_question) - now())) * 1000)
    )::bigint,
    'finished', false
  );
end;
$$;

-- Submits the student's action for the current question.
-- p_action: 'answer' (with p_choice), 'skip', or 'timeout'.
-- Calling it twice for the same question returns the first result and
-- never applies credits twice.
create function public.quiz_submit(p_session uuid, p_position int, p_action text, p_choice int default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_s public.quiz_sessions;
  v_row public.quiz_answers;
  v_first int;
  v_outcome text;
begin
  if p_action not in ('answer', 'skip', 'timeout') then
    raise exception 'invalid_action';
  end if;

  select * into v_s from public.quiz_sessions where id = p_session for update;
  if not found or v_s.user_id <> v_uid then
    raise exception 'quiz_not_found';
  end if;

  select * into v_row from public.quiz_answers where session_id = p_session and position = p_position;
  if not found then
    raise exception 'question_not_found';
  end if;

  -- Already answered: return the stored result (duplicate submission).
  if v_row.outcome is not null then
    return jsonb_build_object(
      'position', v_row.position,
      'outcome', v_row.outcome,
      'selected_index', v_row.selected_index,
      'correct_index', v_row.correct_index,
      'explanation_en', v_row.explanation_en,
      'explanation_ne', v_row.explanation_ne,
      'credit_change', v_row.credit_change,
      'finished', not exists (select 1 from public.quiz_answers where session_id = p_session and outcome is null),
      'duplicate', true
    );
  end if;

  if v_s.status <> 'in_progress' then
    raise exception 'quiz_not_active';
  end if;

  select min(position) into v_first from public.quiz_answers where session_id = p_session and outcome is null;
  if p_position <> v_first or v_row.shown_at is null then
    raise exception 'not_current_question';
  end if;

  if p_action = 'skip' then
    v_outcome := 'skipped';
  elsif p_action = 'timeout' then
    v_outcome := 'timeout';
  else
    if p_choice is null or p_choice < 0 or p_choice >= cardinality(v_row.options) then
      raise exception 'invalid_choice';
    end if;
    -- Answers arriving after the timer (plus a little leeway) are late.
    if now() > v_row.shown_at + make_interval(secs => v_s.seconds_per_question + public.quiz_grace_seconds()) then
      v_outcome := 'timeout';
    elsif p_choice = v_row.correct_index then
      v_outcome := 'correct';
    else
      v_outcome := 'wrong';
    end if;
  end if;

  return public._record_outcome(v_s, p_position, v_outcome, p_choice);
end;
$$;

-- Saves an ALREADY ANSWERED question to the student's notebook.
create function public.notebook_save_from_quiz(p_session uuid, p_position int)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_row public.quiz_answers;
begin
  select a.* into v_row
  from public.quiz_answers a
  join public.quiz_sessions s on s.id = a.session_id
  where a.session_id = p_session and a.position = p_position and s.user_id = v_uid;
  if not found then
    raise exception 'question_not_found';
  end if;
  if v_row.outcome is null then
    raise exception 'answer_first';
  end if;
  insert into public.notebook_entries
    (user_id, question_id, level, category, question_type, prompt, correct_answer, explanation_en, explanation_ne, reason)
  values (
    v_uid, v_row.question_id, v_row.level, v_row.category, v_row.question_type, v_row.prompt,
    v_row.options[v_row.correct_index + 1], v_row.explanation_en, v_row.explanation_ne, 'saved'
  )
  on conflict (user_id, question_id) do nothing;
end;
$$;

-- =====================================================================
-- STUDENT FUNCTIONS
-- =====================================================================

-- Gives the daily login bonus once per Tokyo calendar day and records
-- the day for the "daily active users" report. Returns credits awarded.
create function public.claim_daily_bonus()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_day date := public.tokyo_today();
  v_bonus int;
begin
  insert into public.daily_activity (user_id, day) values (v_uid, v_day)
  on conflict do nothing;
  if not found then
    return 0;
  end if;

  select daily_login_bonus into v_bonus from public.platform_settings where id;
  if coalesce(v_bonus, 0) <= 0 then
    return 0;
  end if;

  insert into public.credit_transactions
    (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
  values (v_uid, v_bonus, v_bonus, 'daily_login', 'Daily login bonus', 'daily:' || v_day,
          'daily:' || v_uid || ':' || v_day)
  on conflict (idempotency_key) do nothing;
  return v_bonus;
end;
$$;

-- Everything the dashboard needs about the logged-in student.
create function public.my_summary()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_p public.profiles;
  v_spend int;
  v_life int;
begin
  select * into v_p from public.profiles where id = v_uid;
  select spendable, lifetime into v_spend, v_life from public.credit_totals(v_uid);
  return jsonb_build_object(
    'username', v_p.username,
    'first_name', v_p.first_name,
    'role', v_p.role,
    'show_in_community', v_p.show_in_community,
    'preferred_language', v_p.preferred_language,
    'joined_at', v_p.created_at,
    'spendable_credits', v_spend,
    'growth', public.growth_for_credits(v_life),
    'daily_bonus_today', coalesce((
      select spendable_delta from public.credit_transactions
      where idempotency_key = 'daily:' || v_uid || ':' || public.tokyo_today()
    ), 0),
    'completed_quizzes', (
      select count(*) from public.quiz_sessions
      where user_id = v_uid and status = 'completed' and mode = 'standard'
    ),
    'notebook_count', (select count(*) from public.notebook_entries where user_id = v_uid),
    'recent', coalesce((
      select jsonb_agg(r order by r.completed_at desc) from (
        select id, scope, category, correct_count, question_count, credits_change, completed_at
        from public.quiz_sessions
        where user_id = v_uid and status = 'completed' and mode = 'standard'
        order by completed_at desc limit 5
      ) r
    ), '[]'::jsonb)
  );
end;
$$;

create function public.update_my_settings(p_show_in_community boolean, p_language text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
begin
  if p_language not in ('en', 'ne') then
    raise exception 'invalid_language';
  end if;
  update public.profiles
  set show_in_community = coalesce(p_show_in_community, show_in_community),
      preferred_language = p_language
  where id = v_uid;
end;
$$;

-- =====================================================================
-- PUBLIC PROFILE, ACTIVITY FEED, LEADERBOARD
-- Only approved public fields are returned: never email, real name,
-- credit balance or credit transactions.
-- =====================================================================

create function public.get_public_profile(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_p public.profiles;
  v_life int;
begin
  perform public.require_active_user();
  select * into v_p from public.profiles where username = lower(p_username);
  if not found or v_p.status <> 'active' then
    return null;
  end if;
  select lifetime into v_life from public.credit_totals(v_p.id);

  return (
    with done as (
      select * from public.quiz_sessions
      where user_id = v_p.id and status = 'completed' and mode = 'standard'
    )
    select jsonb_build_object(
      'username', v_p.username,
      'joined_at', v_p.created_at,
      'growth', public.growth_for_credits(v_life) - 'lifetime_credits' - 'current_min' - 'next_min',
      'growth_percent', (
        select case
          when (g ->> 'next_min') is null then 100
          else least(100, greatest(0, round(100.0 * (v_life - (g ->> 'current_min')::int)
               / nullif((g ->> 'next_min')::int - (g ->> 'current_min')::int, 0))))
        end
        from (select public.growth_for_credits(v_life) as g) x
      ),
      'total_quizzes', (select count(*) from done),
      'total_questions', (select coalesce(sum(question_count), 0) from done),
      'average_percent', (select round(avg(100.0 * correct_count / nullif(question_count, 0)), 1) from done),
      'highest_percent', (select round(max(100.0 * correct_count / nullif(question_count, 0)), 1) from done),
      'perfect_count', (select count(*) from done where correct_count = question_count),
      'distribution', coalesce((
        select jsonb_agg(jsonb_build_object('score', score, 'out_of', out_of, 'count', n)
                         order by out_of desc, score desc)
        from (select correct_count as score, question_count as out_of, count(*) as n
              from done group by 1, 2) d
      ), '[]'::jsonb),
      'progress', coalesce((
        select jsonb_agg(jsonb_build_object('date', completed_at, 'percent',
                         round(100.0 * correct_count / nullif(question_count, 0)), 'scope', scope)
                         order by completed_at)
        from (select * from done order by completed_at desc limit 30) t
      ), '[]'::jsonb),
      'sections', jsonb_build_object(
        'jlpt', coalesce((
          select jsonb_object_agg(scope, jsonb_build_object(
            'quizzes', n, 'average_percent', avg_pct))
          from (select scope, count(*) as n,
                       round(avg(100.0 * correct_count / nullif(question_count, 0)), 1) as avg_pct
                from done where section = 'jlpt' group by scope) s
        ), '{}'::jsonb),
        'driving', jsonb_build_object('quizzes', (select count(*) from done where section = 'driving')),
        'daily_life', jsonb_build_object('quizzes', (select count(*) from done where section = 'daily_life'))
      ),
      'levels_tried', (select count(distinct scope) from done where scope <> 'ALL')
    )
  );
end;
$$;

create function public.get_activity_feed(p_limit int default 30)
returns table (
  username text, section text, scope text, category text,
  score int, out_of int, completed_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.username, s.section, s.scope, s.category, s.correct_count, s.question_count, s.completed_at
  from public.quiz_sessions s
  join public.profiles p on p.id = s.user_id
  where public.require_active_user() is not null
    and s.status = 'completed' and s.mode = 'standard'
    and p.show_in_community and p.status = 'active'
  order by s.completed_at desc
  limit least(greatest(coalesce(p_limit, 30), 1), 100);
$$;

-- p_filter: all, N1..N5, driving, daily_life
-- p_ranking: highest (best single-quiz %), most (quizzes completed),
--            average (average %)
-- Tie-breaks (open decision): more quizzes first, then whoever reached
-- the result earlier.
create function public.get_leaderboard(p_filter text, p_ranking text, p_limit int default 50)
returns table (
  rank bigint, username text, quizzes bigint, best_percent numeric, average_percent numeric
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_active_user();
  if p_filter not in ('all', 'N1', 'N2', 'N3', 'N4', 'N5', 'driving', 'daily_life') then
    raise exception 'invalid_filter';
  end if;
  if p_ranking not in ('highest', 'most', 'average') then
    raise exception 'invalid_ranking';
  end if;

  return query
  with done as (
    select s.user_id, s.completed_at, 100.0 * s.correct_count / nullif(s.question_count, 0) as pct
    from public.quiz_sessions s
    where s.status = 'completed' and s.mode = 'standard'
      and (
        p_filter = 'all'
        or (p_filter in ('N1', 'N2', 'N3', 'N4', 'N5') and s.section = 'jlpt' and s.scope = p_filter)
        or (p_filter = 'driving' and s.section = 'driving')
        or (p_filter = 'daily_life' and s.section = 'daily_life')
      )
  ),
  agg as (
    select d.user_id, count(*) as n, max(d.pct) as best, avg(d.pct) as avg_pct,
           max(d.completed_at) as last_at
    from done d group by d.user_id
  ),
  best_at as (
    select distinct on (d.user_id) d.user_id, d.completed_at as reached_at
    from done d join agg a on a.user_id = d.user_id and d.pct = a.best
    order by d.user_id, d.completed_at
  )
  select
    row_number() over (order by
      case p_ranking when 'highest' then a.best when 'most' then a.n::numeric else a.avg_pct end desc,
      a.n desc,
      case when p_ranking = 'highest' then b.reached_at else a.last_at end asc
    ),
    p.username, a.n, round(a.best, 1), round(a.avg_pct, 1)
  from agg a
  join public.profiles p on p.id = a.user_id
  join best_at b on b.user_id = a.user_id
  where p.show_in_community and p.status = 'active'
  order by 1
  limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

-- =====================================================================
-- LOGIN WITH USERNAME
-- Returns the account's email only when the password is also correct,
-- so this can't be used to look up other people's email addresses.
-- =====================================================================
create function public.resolve_login_email(p_username text, p_password text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select u.email
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.username = lower(trim(p_username))
    and u.encrypted_password is not null
    and u.encrypted_password = extensions.crypt(p_password, u.encrypted_password)
  limit 1;
$$;

-- =====================================================================
-- ADMIN FUNCTIONS (each one checks the caller is an active admin)
-- =====================================================================

create function public.admin_list_students(p_search text default null, p_limit int default 50, p_offset int default 0)
returns table (
  id uuid, username text, email text, first_name text, last_name text, role text, status text,
  created_at timestamptz, last_sign_in_at timestamptz, completed_quizzes bigint,
  spendable_credits int, lifetime_credits int, total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select p.id, p.username, u.email::text, p.first_name, p.last_name, p.role, p.status,
         p.created_at, u.last_sign_in_at,
         (select count(*) from public.quiz_sessions s where s.user_id = p.id and s.status = 'completed' and s.mode = 'standard'),
         c.spendable, c.lifetime,
         count(*) over ()
  from public.profiles p
  join auth.users u on u.id = p.id
  cross join lateral public.credit_totals(p.id) c
  where p_search is null or p_search = ''
     or p.username ilike '%' || p_search || '%'
     or u.email ilike '%' || p_search || '%'
     or (p.first_name || ' ' || p.last_name) ilike '%' || p_search || '%'
  order by p.created_at desc
  limit least(greatest(coalesce(p_limit, 50), 1), 200) offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

create function public.admin_get_student(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_p public.profiles;
  v_u record;
  v_spend int;
  v_life int;
begin
  perform public.require_admin();
  select * into v_p from public.profiles where id = p_user;
  if not found then
    return null;
  end if;
  select email, last_sign_in_at, email_confirmed_at, created_at into v_u from auth.users where id = p_user;
  select spendable, lifetime into v_spend, v_life from public.credit_totals(p_user);
  return jsonb_build_object(
    'id', v_p.id, 'username', v_p.username, 'first_name', v_p.first_name, 'last_name', v_p.last_name,
    'email', v_u.email, 'role', v_p.role, 'status', v_p.status,
    'suspended_reason', v_p.suspended_reason, 'suspended_at', v_p.suspended_at,
    'show_in_community', v_p.show_in_community, 'preferred_language', v_p.preferred_language,
    'created_at', v_p.created_at, 'last_sign_in_at', v_u.last_sign_in_at,
    'email_confirmed_at', v_u.email_confirmed_at,
    'spendable_credits', v_spend, 'growth', public.growth_for_credits(v_life),
    'notebook_count', (select count(*) from public.notebook_entries where user_id = p_user)
  );
end;
$$;

create function public.admin_set_student_status(p_user uuid, p_status text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
begin
  if p_status not in ('active', 'suspended') then
    raise exception 'invalid_status';
  end if;
  if p_user = v_admin then
    raise exception 'cannot_change_own_status';
  end if;
  update public.profiles
  set status = p_status,
      suspended_reason = case when p_status = 'suspended' then nullif(trim(coalesce(p_reason, '')), '') end,
      suspended_at = case when p_status = 'suspended' then now() end
  where id = p_user;
  if not found then
    raise exception 'student_not_found';
  end if;
  perform public.log_admin_action(
    case when p_status = 'suspended' then 'suspend_student' else 'reactivate_student' end,
    p_user, p_reason, '{}'::jsonb
  );
end;
$$;

-- Permanently deletes the account and its personal learning data
-- (profile, quiz history, notebook, credit records). The admin log entry
-- is kept. Requires typing the username to confirm.
create function public.admin_delete_student(p_user uuid, p_confirm_username text, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_p public.profiles;
begin
  select * into v_p from public.profiles where id = p_user;
  if not found then
    raise exception 'student_not_found';
  end if;
  if p_user = v_admin then
    raise exception 'cannot_delete_self';
  end if;
  if v_p.role = 'admin' then
    raise exception 'cannot_delete_admin';
  end if;
  if p_confirm_username is distinct from v_p.username then
    raise exception 'confirmation_mismatch';
  end if;
  if nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'reason_required';
  end if;
  perform public.log_admin_action('delete_student', p_user, p_reason,
    jsonb_build_object('username', v_p.username, 'joined_at', v_p.created_at));
  delete from auth.users where id = p_user;
end;
$$;

-- p_kind: 'add' or 'deduct'. p_count_toward_growth only applies to 'add'.
create function public.admin_adjust_credits(
  p_user uuid, p_kind text, p_amount int, p_reason text, p_count_toward_growth boolean default true
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
begin
  if p_kind not in ('add', 'deduct') then
    raise exception 'invalid_kind';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 1000000 then
    raise exception 'invalid_amount';
  end if;
  if nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'reason_required';
  end if;
  if not exists (select 1 from public.profiles where id = p_user) then
    raise exception 'student_not_found';
  end if;

  insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, admin_id)
  values (
    p_user,
    case when p_kind = 'add' then p_amount else -p_amount end,
    case when p_kind = 'add' and coalesce(p_count_toward_growth, true) then p_amount else 0 end,
    case when p_kind = 'add' then 'admin_add' else 'admin_deduct' end,
    trim(p_reason), 'admin', v_admin
  );
  perform public.log_admin_action('adjust_credits', p_user, p_reason,
    jsonb_build_object('kind', p_kind, 'amount', p_amount, 'count_toward_growth', p_count_toward_growth));
end;
$$;

create function public.admin_edit_credit_transaction(
  p_id uuid, p_spendable_delta int, p_lifetime_delta int, p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t public.credit_transactions;
begin
  perform public.require_admin();
  if nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'reason_required';
  end if;
  select * into v_t from public.credit_transactions where id = p_id for update;
  if not found then
    raise exception 'transaction_not_found';
  end if;
  update public.credit_transactions
  set spendable_delta = p_spendable_delta, lifetime_delta = p_lifetime_delta, updated_at = now()
  where id = p_id;
  perform public.log_admin_action('edit_credit_transaction', v_t.user_id, p_reason,
    jsonb_build_object('transaction_id', p_id, 'kind', v_t.kind,
      'old', jsonb_build_object('spendable', v_t.spendable_delta, 'lifetime', v_t.lifetime_delta),
      'new', jsonb_build_object('spendable', p_spendable_delta, 'lifetime', p_lifetime_delta)));
end;
$$;

create function public.admin_delete_credit_transaction(p_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_t public.credit_transactions;
begin
  perform public.require_admin();
  if nullif(trim(coalesce(p_reason, '')), '') is null then
    raise exception 'reason_required';
  end if;
  delete from public.credit_transactions where id = p_id returning * into v_t;
  if not found then
    raise exception 'transaction_not_found';
  end if;
  perform public.log_admin_action('delete_credit_transaction', v_t.user_id, p_reason, to_jsonb(v_t));
end;
$$;

-- p_settings: [{"scope":"N5","question_count":10,"seconds_per_question":15}, ...]
create function public.admin_update_quiz_settings(p_settings jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_item jsonb;
  v_old jsonb;
begin
  select jsonb_agg(to_jsonb(q) order by scope) into v_old from public.quiz_settings q;
  for v_item in select * from jsonb_array_elements(p_settings) loop
    update public.quiz_settings
    set question_count = (v_item ->> 'question_count')::int,
        seconds_per_question = (v_item ->> 'seconds_per_question')::int,
        updated_at = now(), updated_by = v_admin
    where scope = v_item ->> 'scope';
    if not found then
      raise exception 'invalid_scope';
    end if;
  end loop;
  perform public.log_admin_action('update_quiz_settings', null, null,
    jsonb_build_object('old', v_old, 'new', p_settings));
end;
$$;

-- p_rules: [{"level":"N5","correct_reward":2,"wrong_penalty":2,"skip_penalty":1}, ...]
create function public.admin_update_credit_rules(p_rules jsonb, p_daily_login_bonus int, p_mark_confirmed boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin uuid := public.require_admin();
  v_item jsonb;
  v_old jsonb;
begin
  select jsonb_build_object(
    'rules', (select jsonb_agg(to_jsonb(r) order by level) from public.credit_rules r),
    'daily_login_bonus', (select daily_login_bonus from public.platform_settings where id)
  ) into v_old;
  for v_item in select * from jsonb_array_elements(p_rules) loop
    update public.credit_rules
    set correct_reward = (v_item ->> 'correct_reward')::int,
        wrong_penalty = (v_item ->> 'wrong_penalty')::int,
        skip_penalty = (v_item ->> 'skip_penalty')::int,
        updated_at = now(), updated_by = v_admin
    where level = v_item ->> 'level';
    if not found then
      raise exception 'invalid_level';
    end if;
  end loop;
  update public.platform_settings
  set daily_login_bonus = p_daily_login_bonus,
      credit_values_confirmed = credit_values_confirmed or coalesce(p_mark_confirmed, false),
      updated_at = now(), updated_by = v_admin
  where id;
  perform public.log_admin_action('update_credit_rules', null, null,
    jsonb_build_object('old', v_old, 'new', jsonb_build_object('rules', p_rules, 'daily_login_bonus', p_daily_login_bonus)));
end;
$$;

-- Checks a proposed growth-level table; raises with a clear message if
-- it's invalid. p_levels: [{"level":1,"name":"...","min_lifetime_credits":0}, ...]
create function public._validate_growth_levels(p_levels jsonb)
returns void
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_n int := jsonb_array_length(p_levels);
  v_i int;
  v_item jsonb;
  v_prev int := -1;
begin
  if v_n < 1 or v_n > 200 then
    raise exception 'growth_levels: between 1 and 200 levels required';
  end if;
  for v_i in 0 .. v_n - 1 loop
    v_item := p_levels -> v_i;
    if (v_item ->> 'level')::int <> v_i + 1 then
      raise exception 'growth_levels: levels must be numbered 1, 2, 3, ... in order';
    end if;
    if nullif(trim(coalesce(v_item ->> 'name', '')), '') is null then
      raise exception 'growth_levels: level % needs a name', v_i + 1;
    end if;
    if v_i = 0 and (v_item ->> 'min_lifetime_credits')::int <> 0 then
      raise exception 'growth_levels: level 1 must start at 0 credits';
    end if;
    if (v_item ->> 'min_lifetime_credits')::int <= v_prev then
      raise exception 'growth_levels: each level must need more credits than the one before (level %)', v_i + 1;
    end if;
    v_prev := (v_item ->> 'min_lifetime_credits')::int;
  end loop;
end;
$$;

-- How many students would be at each level under a proposed table.
create function public.admin_preview_growth_levels(p_levels jsonb)
returns table (level int, name text, min_lifetime_credits int, students bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  perform public._validate_growth_levels(p_levels);
  return query
  with lv as (
    select (e ->> 'level')::int as level, e ->> 'name' as name, (e ->> 'min_lifetime_credits')::int as min_c
    from jsonb_array_elements(p_levels) e
  ),
  st as (
    select p.id, c.lifetime
    from public.profiles p cross join lateral public.credit_totals(p.id) c
  ),
  placed as (
    select (select max(lv.level) from lv where lv.min_c <= st.lifetime) as level from st
  )
  select lv.level, lv.name, lv.min_c, (select count(*) from placed where placed.level = lv.level)
  from lv order by lv.level;
end;
$$;

create function public.admin_save_growth_levels(p_levels jsonb, p_mark_confirmed boolean default false)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
begin
  perform public.require_admin();
  perform public._validate_growth_levels(p_levels);
  select jsonb_agg(to_jsonb(g) order by level) into v_old from public.growth_levels g;
  delete from public.growth_levels where true;
  insert into public.growth_levels (level, name, min_lifetime_credits)
  select (e ->> 'level')::int, trim(e ->> 'name'), (e ->> 'min_lifetime_credits')::int
  from jsonb_array_elements(p_levels) e;
  update public.platform_settings
  set growth_levels_confirmed = growth_levels_confirmed or coalesce(p_mark_confirmed, false),
      updated_at = now(), updated_by = auth.uid()
  where id;
  perform public.log_admin_action('update_growth_levels', null, null,
    jsonb_build_object('old', v_old, 'new', p_levels));
end;
$$;

-- Applies a reviewed question import. p_rows is the FULL list from the
-- source for this section; questions missing from it are deactivated
-- (never deleted). Returns counts.
create function public.admin_apply_question_import(p_rows jsonb, p_source_url text, p_section text default 'jlpt')
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_new int;
  v_updated int;
  v_deactivated int;
begin
  perform public.require_admin();
  if p_section not in ('jlpt', 'driving', 'daily_life') then
    raise exception 'invalid_section';
  end if;

  create temporary table _incoming on commit drop as
  select
    trim(e ->> 'id') as id,
    nullif(trim(e ->> 'level'), '') as level,
    trim(e ->> 'category') as category,
    trim(e ->> 'question_type') as question_type,
    trim(e ->> 'prompt') as prompt,
    trim(e ->> 'correct_answer') as correct_answer,
    array(select trim(x) from jsonb_array_elements_text(e -> 'wrong_answers') x where trim(x) <> '') as wrong_answers,
    nullif(trim(coalesce(e ->> 'explanation_en', '')), '') as explanation_en,
    nullif(trim(coalesce(e ->> 'explanation_ne', '')), '') as explanation_ne
  from jsonb_array_elements(p_rows) e;

  if exists (select id from _incoming group by id having count(*) > 1) then
    raise exception 'duplicate_ids_in_import';
  end if;
  if exists (select 1 from _incoming i join public.questions q on q.id = i.id and q.section <> p_section) then
    raise exception 'id_used_in_other_section';
  end if;

  select count(*) into v_new from _incoming i where not exists (select 1 from public.questions q where q.id = i.id);

  insert into public.questions as q
    (id, section, level, category, question_type, prompt, correct_answer, wrong_answers, explanation_en, explanation_ne, is_active)
  select id, p_section, level, category, question_type, prompt, correct_answer, wrong_answers, explanation_en, explanation_ne, true
  from _incoming
  on conflict (id) do update
  set level = excluded.level, category = excluded.category, question_type = excluded.question_type,
      prompt = excluded.prompt, correct_answer = excluded.correct_answer,
      wrong_answers = excluded.wrong_answers, explanation_en = excluded.explanation_en,
      explanation_ne = excluded.explanation_ne, is_active = true, updated_at = now()
  where (q.level, q.category, q.question_type, q.prompt, q.correct_answer, q.wrong_answers,
         q.explanation_en, q.explanation_ne, q.is_active)
    is distinct from
        (excluded.level, excluded.category, excluded.question_type, excluded.prompt, excluded.correct_answer,
         excluded.wrong_answers, excluded.explanation_en, excluded.explanation_ne, true);
  get diagnostics v_updated = row_count;

  update public.questions q set is_active = false, updated_at = now()
  where q.section = p_section and q.is_active
    and not exists (select 1 from _incoming i where i.id = q.id);
  get diagnostics v_deactivated = row_count;

  update public.platform_settings set question_source_url = p_source_url, updated_at = now(), updated_by = auth.uid() where id;

  perform public.log_admin_action('import_questions', null, null, jsonb_build_object(
    'source', p_source_url, 'section', p_section, 'total', jsonb_array_length(p_rows),
    'new', v_new, 'updated', v_updated - v_new, 'deactivated', v_deactivated));

  return jsonb_build_object('new', v_new, 'updated', v_updated - v_new, 'deactivated', v_deactivated);
end;
$$;

-- Daily numbers for the Reports page (Asia/Tokyo days).
create function public.admin_reports(p_days int default 30)
returns table (day date, active_users bigint, new_registrations bigint, quizzes_completed bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return query
  select d::date,
    (select count(*) from public.daily_activity a where a.day = d::date),
    (select count(*) from public.profiles p where (p.created_at at time zone 'Asia/Tokyo')::date = d::date),
    (select count(*) from public.quiz_sessions s
      where s.status = 'completed' and (s.completed_at at time zone 'Asia/Tokyo')::date = d::date)
  from generate_series(
    public.tokyo_today() - (least(greatest(coalesce(p_days, 30), 1), 365) - 1),
    public.tokyo_today(), interval '1 day'
  ) d
  order by 1;
end;
$$;

-- =====================================================================
-- ROW LEVEL SECURITY
-- Reads: students see only their own private rows; admins see all.
-- Writes: none directly — only through the functions above.
-- =====================================================================
alter table public.profiles enable row level security;
alter table public.questions enable row level security;
alter table public.quiz_settings enable row level security;
alter table public.credit_rules enable row level security;
alter table public.platform_settings enable row level security;
alter table public.growth_levels enable row level security;
alter table public.quiz_sessions enable row level security;
alter table public.quiz_answers enable row level security;
alter table public.notebook_entries enable row level security;
alter table public.credit_transactions enable row level security;
alter table public.daily_activity enable row level security;
alter table public.admin_logs enable row level security;

create policy "own profile or admin" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin());

-- Students can't read the question bank (it contains the answers).
create policy "admin reads questions" on public.questions
  for select to authenticated using (public.is_admin());

create policy "logged-in users read quiz settings" on public.quiz_settings
  for select to authenticated using (true);
create policy "logged-in users read credit rules" on public.credit_rules
  for select to authenticated using (true);
create policy "logged-in users read growth levels" on public.growth_levels
  for select to authenticated using (true);
create policy "logged-in users read platform settings" on public.platform_settings
  for select to authenticated using (true);

create policy "own quizzes or admin" on public.quiz_sessions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- Students only see questions they've already answered (so the correct
-- answer of the current question can't be read early).
create policy "own answered questions or admin" on public.quiz_answers
  for select to authenticated using (
    public.is_admin()
    or (outcome is not null and exists (
      select 1 from public.quiz_sessions s where s.id = session_id and s.user_id = auth.uid()))
  );

create policy "own notebook or admin" on public.notebook_entries
  for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "delete own notebook entries" on public.notebook_entries
  for delete to authenticated using (user_id = auth.uid());

create policy "own credits or admin" on public.credit_transactions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

create policy "admin reads daily activity" on public.daily_activity
  for select to authenticated using (public.is_admin());

create policy "admin reads admin logs" on public.admin_logs
  for select to authenticated using (public.is_admin());

-- Belt and braces: remove direct write access for browser roles.
revoke insert, update, delete, truncate on all tables in schema public from anon, authenticated;
grant delete on public.notebook_entries to authenticated;
revoke all on all tables in schema public from anon;

-- Functions: nobody by default, then grant what the app calls.
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.is_admin(),
  public.start_quiz(text, text),
  public.start_notebook_quiz(),
  public.quiz_current(uuid),
  public.quiz_submit(uuid, int, text, int),
  public.notebook_save_from_quiz(uuid, int),
  public.claim_daily_bonus(),
  public.my_summary(),
  public.update_my_settings(boolean, text),
  public.get_public_profile(text),
  public.get_activity_feed(int),
  public.get_leaderboard(text, text, int),
  public.admin_list_students(text, int, int),
  public.admin_get_student(uuid),
  public.admin_set_student_status(uuid, text, text),
  public.admin_delete_student(uuid, text, text),
  public.admin_adjust_credits(uuid, text, int, text, boolean),
  public.admin_edit_credit_transaction(uuid, int, int, text),
  public.admin_delete_credit_transaction(uuid, text),
  public.admin_update_quiz_settings(jsonb),
  public.admin_update_credit_rules(jsonb, int, boolean),
  public.admin_preview_growth_levels(jsonb),
  public.admin_save_growth_levels(jsonb, boolean),
  public.admin_apply_question_import(jsonb, text, text),
  public.admin_reports(int)
to authenticated;

-- Username login happens before the user is logged in.
grant execute on function public.resolve_login_email(text, text) to anon, authenticated;

-- =====================================================================
-- INITIAL SETTINGS
-- Quiz defaults are CONFIRMED (10 questions, 15 seconds).
-- Credit values and growth levels are PLACEHOLDERS until confirmed; the
-- admin panel shows a warning until an admin confirms them.
-- =====================================================================
insert into public.quiz_settings (scope, question_count, seconds_per_question) values
  ('N1', 10, 15), ('N2', 10, 15), ('N3', 10, 15), ('N4', 10, 15), ('N5', 10, 15), ('ALL', 10, 15);

insert into public.credit_rules (level, correct_reward, wrong_penalty, skip_penalty) values
  ('N5', 2, 2, 1), ('N4', 3, 2, 1), ('N3', 4, 3, 1), ('N2', 5, 3, 2), ('N1', 6, 4, 2);

insert into public.platform_settings (id, daily_login_bonus) values (true, 5);

-- 30 levels, top level "Master". Thresholds grow gradually.
insert into public.growth_levels (level, name, min_lifetime_credits)
select n,
       case when n = 30 then 'Master' else 'Level ' || n end,
       case when n = 1 then 0 else (10 * (n - 1) * (n - 1) + 40 * (n - 1)) end
from generate_series(1, 30) n;

-- Profiles for anyone who registered before this schema existed.
insert into public.profiles (id, username, first_name, last_name)
select u.id,
       public.generate_username(coalesce(u.raw_user_meta_data ->> 'first_name', ''), coalesce(u.raw_user_meta_data ->> 'last_name', '')),
       coalesce(u.raw_user_meta_data ->> 'first_name', ''),
       coalesce(u.raw_user_meta_data ->> 'last_name', '')
from auth.users u
where not exists (select 1 from public.profiles p where p.id = u.id)
order by u.created_at;

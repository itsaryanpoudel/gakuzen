-- =====================================================================
-- Gakuzen — Dashboards for admins, teachers and other staff roles
--
-- * One dashboard made of boxes ("widgets"). Admin → Dashboard settings
--   decides which boxes each role sees (checkboxes per role, stored in
--   role_dashboard_widgets). Until something is saved: admins see every
--   box, teachers the teacher set, roles added later nothing.
-- * Who is counted: an admin sees everyone; every other role sees only
--   the students in the classes they teach (for a role without classes,
--   nothing). This is checked here in the database, not in the app.
-- * Some boxes are admin-only and can never be given to another role:
--   credits & penalties and the admin log (plus, inside "Needs
--   attention", suspended accounts and popup numbers).
-- * Students never get this dashboard (they have their own Home page).
-- * badge_awards.silent: badges recorded without a pop-up (accounts that
--   existed before migration 0014) are not counted as "won".
--
-- HOW TO RUN: Supabase → SQL Editor → New query → paste → Run (after
-- 0001–0014). Safe to run twice. Existing data is not changed.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Badges recorded silently don't count as "won" in the numbers
-- ---------------------------------------------------------------------
alter table public.badge_awards add column if not exists silent boolean not null default false;

create or replace function public.claim_badges(p_ids text[])
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_baseline boolean;
  v_new text[];
begin
  if v_uid is null then
    raise exception 'not_authenticated';
  end if;
  if p_ids is null or cardinality(p_ids) > 200
     or exists (select 1 from unnest(p_ids) b where b is null or b !~ '^[a-z]{1,20}(-[A-Za-z0-9]{1,10})?$') then
    raise exception 'invalid_request';
  end if;

  -- First check for an account from before this feature: record silently.
  delete from public.badge_awards where user_id = v_uid and badge_id = '_baseline';
  v_baseline := found;

  with ins as (
    insert into public.badge_awards (user_id, badge_id, silent)
    select distinct v_uid, b, v_baseline from unnest(p_ids) b
    on conflict do nothing
    returning badge_id
  )
  select coalesce(array_agg(badge_id order by badge_id), '{}') into v_new from ins;

  return case when v_baseline then '{}'::text[] else v_new end;
end;
$$;

-- ---------------------------------------------------------------------
-- Faster dashboard numbers
-- ---------------------------------------------------------------------
create index if not exists quiz_answers_answered_idx on public.quiz_answers (answered_at) where answered_at is not null;
create index if not exists credit_transactions_created_idx on public.credit_transactions (created_at);
create index if not exists badge_awards_earned_idx on public.badge_awards (earned_at);
create index if not exists flashcard_progress_reviewed_idx on public.flashcard_progress (last_reviewed_at) where last_reviewed_at is not null;
create index if not exists profiles_created_idx on public.profiles (created_at);

-- ---------------------------------------------------------------------
-- The boxes, and which role sees which
-- ---------------------------------------------------------------------
-- key, order, admin-only, on for teachers by default
create or replace function public._dashboard_widgets()
returns table (key text, sort int, admin_only boolean, teacher_default boolean)
language sql
immutable
set search_path = ''
as $$
  values
    ('numbers', 1, false, true),
    ('live', 2, false, true),
    ('accuracy', 3, false, true),
    ('questions', 4, false, true),
    ('comeback', 5, false, true),
    ('countries', 6, false, true),
    ('goals', 7, false, true),
    ('top', 8, false, true),
    ('attention', 9, false, true),
    ('charts', 10, false, true),
    ('bank', 11, false, false),
    ('credits', 12, true, false),
    ('adminlog', 13, true, false)
$$;

create table if not exists public.role_dashboard_widgets (
  role_key text not null references public.roles (key) on update cascade on delete cascade,
  widget text not null,
  enabled boolean not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  primary key (role_key, widget)
);
alter table public.role_dashboard_widgets enable row level security;
revoke all on public.role_dashboard_widgets from anon, authenticated;

-- The boxes a role sees: saved choice, else the default; admin-only boxes
-- only for admins; nothing for students.
create or replace function public._dashboard_enabled(p_role text)
returns text[]
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array_agg(w.key order by w.sort), '{}')
  from public._dashboard_widgets() w
  left join public.role_dashboard_widgets s on s.role_key = p_role and s.widget = w.key
  where p_role is distinct from 'student'
    and (not w.admin_only or p_role = 'admin')
    and coalesce(s.enabled, case when p_role = 'admin' then true when p_role = 'teacher' then w.teacher_default else false end)
$$;

revoke all on function public._dashboard_widgets() from public, anon, authenticated;
revoke all on function public._dashboard_enabled(text) from public, anon, authenticated;

-- Admin → Dashboard settings: every box, every role (except students) and what each sees.
create or replace function public.admin_dashboard_settings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'widgets', (select jsonb_agg(jsonb_build_object('key', w.key, 'admin_only', w.admin_only) order by w.sort)
                from public._dashboard_widgets() w),
    'roles', (select coalesce(jsonb_agg(jsonb_build_object('key', r.key, 'name', r.name,
                                                           'enabled', to_jsonb(public._dashboard_enabled(r.key)))
                                        order by r.sort, r.key), '[]'::jsonb)
              from public.roles r where r.key <> 'student')
  );
end;
$$;

-- Save the checkboxes: {"teacher": ["numbers", "live", …], "admin": […]}.
create or replace function public.admin_set_dashboard_widgets(p_settings jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_admin();
  v_role text;
  v_list jsonb;
  v_ids text[];
begin
  if p_settings is null or jsonb_typeof(p_settings) <> 'object' then
    raise exception 'invalid_request';
  end if;
  for v_role, v_list in select key, value from jsonb_each(p_settings) loop
    if v_role = 'student' or not exists (select 1 from public.roles r where r.key = v_role) then
      raise exception 'invalid_role';
    end if;
    if jsonb_typeof(v_list) <> 'array' then
      raise exception 'invalid_request';
    end if;
    v_ids := array(select jsonb_array_elements_text(v_list));
    if exists (select 1 from unnest(v_ids) x where x not in (select w.key from public._dashboard_widgets() w)) then
      raise exception 'invalid_request';
    end if;
    if v_role <> 'admin' and exists (
      select 1 from unnest(v_ids) x join public._dashboard_widgets() w on w.key = x where w.admin_only
    ) then
      raise exception 'admin_only_widget';
    end if;
    insert into public.role_dashboard_widgets (role_key, widget, enabled, updated_by)
    select v_role, w.key, w.key = any (v_ids), v_uid
    from public._dashboard_widgets() w
    where not w.admin_only or v_role = 'admin'
    on conflict (role_key, widget) do update
      set enabled = excluded.enabled, updated_at = now(), updated_by = excluded.updated_by;
  end loop;
  perform public.log_admin_action('dashboard_settings', null, null, p_settings);
end;
$$;

-- ---------------------------------------------------------------------
-- Live activity (the dashboard box and its "See all" page)
-- ---------------------------------------------------------------------
-- Newest first: finished quizzes, badges won, new accounts (everyone) or
-- class joins (own classes), flashcards (one line per person and day) and
-- OKs on events / messages. p_all: everyone; otherwise only p_ids (the
-- caller's students) and, for OKs, only the caller's own messages.
-- Internal: not callable by users (staff_dashboard / staff_activity decide
-- who may see what).
create or replace function public._staff_live(
  p_uid uuid, p_all boolean, p_ids uuid[], p_since timestamptz, p_before timestamptz, p_kind text, p_limit int
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  with x as (
    (select 'quiz' as kind, s.completed_at as at, s.user_id,
            jsonb_build_object('scope', s.scope, 'category', s.category, 'mode', s.mode,
                               'correct', s.correct_count, 'total', s.question_count) as d
     from public.quiz_sessions s
     where (p_kind is null or p_kind = 'quiz') and s.status = 'completed' and s.completed_at > p_since
       and (p_before is null or s.completed_at < p_before) and (p_all or s.user_id = any (p_ids))
     order by s.completed_at desc limit p_limit)
    union all
    (select 'badge', b.earned_at, b.user_id, jsonb_build_object('badge', b.badge_id)
     from public.badge_awards b
     where (p_kind is null or p_kind = 'badge') and b.earned_at > p_since and (p_before is null or b.earned_at < p_before)
       and not b.silent and b.badge_id <> '_baseline' and (p_all or b.user_id = any (p_ids))
     order by b.earned_at desc limit p_limit)
    union all
    (select 'joined', p.created_at, p.id, '{}'::jsonb
     from public.profiles p
     where (p_kind is null or p_kind = 'joined') and p_all and p.created_at > p_since
       and (p_before is null or p.created_at < p_before)
     order by p.created_at desc limit p_limit)
    union all
    (select 'joined_class', m.joined_at, m.student_id, jsonb_build_object('class', c.name)
     from public.class_members m join public.classes c on c.id = m.class_id
     where (p_kind is null or p_kind = 'joined') and not p_all and c.teacher_id = p_uid and m.joined_at > p_since
       and (p_before is null or m.joined_at < p_before)
     order by m.joined_at desc limit p_limit)
    union all
    (select 'cards', max(f.last_reviewed_at), f.user_id, jsonb_build_object('n', count(*))
     from public.flashcard_progress f
     where (p_kind is null or p_kind = 'cards') and f.last_reviewed_at > p_since
       and (p_before is null or f.last_reviewed_at < p_before) and (p_all or f.user_id = any (p_ids))
     group by f.user_id, (f.last_reviewed_at at time zone 'Asia/Tokyo')::date
     order by 2 desc limit p_limit)
    union all
    (select 'ok', c.confirmed_at, c.user_id, jsonb_build_object('title', e.title)
     from public.event_confirmations c join public.events e on e.id = c.event_id
     where (p_kind is null or p_kind = 'ok') and c.confirmed_at > p_since and (p_before is null or c.confirmed_at < p_before)
       and (p_all or (c.user_id = any (p_ids) and e.created_by = p_uid))
     order by c.confirmed_at desc limit p_limit)
  )
  select coalesce(jsonb_agg(jsonb_build_object('kind', y.kind, 'at', y.at, 'username', y.username,
                                               'role', y.role, 'role_name', y.role_name, 'd', y.d) order by y.at desc), '[]'::jsonb)
  from (select x.*, p.username, p.role, r.name as role_name
        from x join public.profiles p on p.id = x.user_id left join public.roles r on r.key = p.role
        order by x.at desc limit p_limit) y
$$;
revoke all on function public._staff_live(uuid, boolean, uuid[], timestamptz, timestamptz, text, int) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- The dashboard data
-- ---------------------------------------------------------------------
-- p_days: 1 (today), 7, 30 or 90. p_view_as: admins only — what that role
-- would see (View As); the people counted are then the admin's own classes.
create or replace function public.staff_dashboard(p_days int default 1, p_view_as text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_real text;
  v_role text;
  v_w text[];
  v_all boolean;
  v_ids uuid[] := '{}';
  v_today date := public.tokyo_today();
  v_from date;
  v_prev date;
  v_sfrom date;
  v_lo date;
  v_from_ts timestamptz;
  v_prev_ts timestamptz;
  v_lo_ts timestamptz;
  v_out jsonb;
  v_part jsonb;
begin
  if p_days is null or p_days not in (1, 7, 30, 90) then
    raise exception 'invalid_request';
  end if;
  select p.role into v_real from public.profiles p where p.id = v_uid;
  v_role := v_real;
  if p_view_as is not null then
    if v_real <> 'admin' then
      raise exception 'admin_only';
    end if;
    if not exists (select 1 from public.roles r where r.key = p_view_as) then
      raise exception 'invalid_role';
    end if;
    v_role := p_view_as;
  end if;
  if v_role = 'student' then
    raise exception 'not_allowed';
  end if;

  v_w := public._dashboard_enabled(v_role);
  v_all := v_role = 'admin' and v_real = 'admin';
  if not v_all then
    select coalesce(array_agg(distinct m.student_id), '{}') into v_ids
    from public.class_members m join public.classes c on c.id = m.class_id
    where c.teacher_id = v_uid;
  end if;

  v_from := v_today - (p_days - 1);
  v_prev := v_from - p_days;                                     -- previous period: v_prev … v_from - 1
  v_sfrom := case when p_days = 1 then v_today - 13 else v_from end;  -- trend lines / charts
  v_lo := least(v_prev, v_sfrom);
  v_from_ts := v_from::timestamp at time zone 'Asia/Tokyo';
  v_prev_ts := v_prev::timestamp at time zone 'Asia/Tokyo';
  v_lo_ts := v_lo::timestamp at time zone 'Asia/Tokyo';

  v_out := jsonb_build_object(
    'role', v_role,
    'role_name', (select r.name from public.roles r where r.key = v_role),
    'viewer', (select jsonb_build_object('username', p.username, 'role', p.role, 'role_name', r.name)
               from public.profiles p left join public.roles r on r.key = p.role where p.id = v_uid),
    'preview', p_view_as is not null,
    'scope', case when v_all then 'all' else 'classes' end,
    'classes', case when v_all then null else (select count(*) from public.classes c where c.teacher_id = v_uid) end,
    'widgets', to_jsonb(v_w),
    'days', p_days,
    'today', v_today,
    'series_from', v_sfrom,
    'generated_at', now()
  );

  -- Numbers (tiles) and daily charts --------------------------------------
  if v_w && array['numbers', 'charts'] then
    with ev as (
      select 'active' as k, a.day, a.user_id, 1 as v
      from public.daily_activity a
      where a.day >= v_lo and (v_all or a.user_id = any (v_ids))
      union all
      select 'quizzes', (s.completed_at at time zone 'Asia/Tokyo')::date, s.user_id, 1
      from public.quiz_sessions s
      where s.status = 'completed' and s.completed_at >= v_lo_ts and (v_all or s.user_id = any (v_ids))
      union all
      select case when a.outcome = 'correct' then 'correct' else 'wrong' end,
             (a.answered_at at time zone 'Asia/Tokyo')::date, s.user_id, 1
      from public.quiz_answers a join public.quiz_sessions s on s.id = a.session_id
      where a.answered_at >= v_lo_ts and a.outcome is not null and (v_all or s.user_id = any (v_ids))
      union all
      select 'cards', f.day, f.user_id, f.cards
      from public.flashcard_days f
      where f.day >= v_lo and (v_all or f.user_id = any (v_ids))
      union all
      select 'badges', (b.earned_at at time zone 'Asia/Tokyo')::date, b.user_id, 1
      from public.badge_awards b
      where b.earned_at >= v_lo_ts and not b.silent and b.badge_id <> '_baseline' and (v_all or b.user_id = any (v_ids))
      union all
      -- new students: new accounts (admin) / joined one of your classes (others)
      select 'joined', (p.created_at at time zone 'Asia/Tokyo')::date, p.id, 1
      from public.profiles p
      where v_all and p.role = 'student' and p.created_at >= v_lo_ts
      union all
      select 'joined', (min(m.joined_at) at time zone 'Asia/Tokyo')::date, m.student_id, 1
      from public.class_members m join public.classes c on c.id = m.class_id
      where not v_all and c.teacher_id = v_uid
      group by m.student_id
      having min(m.joined_at) >= v_lo_ts
    ),
    days as (select g::date as day from generate_series(v_sfrom, v_today, interval '1 day') g),
    per_day as (
      select d.day,
             coalesce(count(distinct e.user_id) filter (where e.k = 'active'), 0) as active,
             coalesce(sum(e.v) filter (where e.k = 'quizzes'), 0) as quizzes,
             coalesce(sum(e.v) filter (where e.k in ('correct', 'wrong')), 0) as answers,
             coalesce(sum(e.v) filter (where e.k = 'correct'), 0) as correct,
             coalesce(sum(e.v) filter (where e.k = 'cards'), 0) as cards,
             coalesce(sum(e.v) filter (where e.k = 'badges'), 0) as badges,
             coalesce(sum(e.v) filter (where e.k = 'joined'), 0) as joined
      from days d left join ev e on e.day = d.day
      group by d.day
    ),
    tot as (
      select
        count(distinct user_id) filter (where k = 'active' and day >= v_from) as active_now,
        count(distinct user_id) filter (where k = 'active' and day >= v_prev and day < v_from) as active_prev,
        coalesce(sum(v) filter (where k = 'quizzes' and day >= v_from), 0) as quizzes_now,
        coalesce(sum(v) filter (where k = 'quizzes' and day >= v_prev and day < v_from), 0) as quizzes_prev,
        coalesce(sum(v) filter (where k in ('correct', 'wrong') and day >= v_from), 0) as answers_now,
        coalesce(sum(v) filter (where k in ('correct', 'wrong') and day >= v_prev and day < v_from), 0) as answers_prev,
        coalesce(sum(v) filter (where k = 'correct' and day >= v_from), 0) as correct_now,
        coalesce(sum(v) filter (where k = 'correct' and day >= v_prev and day < v_from), 0) as correct_prev,
        coalesce(sum(v) filter (where k = 'cards' and day >= v_from), 0) as cards_now,
        coalesce(sum(v) filter (where k = 'cards' and day >= v_prev and day < v_from), 0) as cards_prev,
        coalesce(sum(v) filter (where k = 'badges' and day >= v_from), 0) as badges_now,
        coalesce(sum(v) filter (where k = 'badges' and day >= v_prev and day < v_from), 0) as badges_prev,
        coalesce(sum(v) filter (where k = 'joined' and day >= v_from), 0) as joined_now,
        coalesce(sum(v) filter (where k = 'joined' and day >= v_prev and day < v_from), 0) as joined_prev
      from ev
    )
    select jsonb_build_object(
      'numbers', jsonb_build_object(
        'students', jsonb_build_object(
          'v', case when v_all then (select count(*) from public.profiles p where p.role = 'student') else cardinality(v_ids) end,
          'new', t.joined_now, 'new_prev', t.joined_prev,
          's', (select jsonb_agg(joined order by day) from per_day)),
        'active', jsonb_build_object('v', t.active_now, 'p', t.active_prev, 's', (select jsonb_agg(active order by day) from per_day)),
        'quizzes', jsonb_build_object('v', t.quizzes_now, 'p', t.quizzes_prev, 's', (select jsonb_agg(quizzes order by day) from per_day)),
        'answers', jsonb_build_object('v', t.answers_now, 'p', t.answers_prev, 's', (select jsonb_agg(answers order by day) from per_day)),
        'accuracy', jsonb_build_object(
          'v', case when t.answers_now > 0 then round(100.0 * t.correct_now / t.answers_now, 1) end,
          'p', case when t.answers_prev > 0 then round(100.0 * t.correct_prev / t.answers_prev, 1) end,
          's', (select jsonb_agg(case when answers > 0 then round(100.0 * correct / answers) else null end order by day) from per_day)),
        'cards', jsonb_build_object('v', t.cards_now, 'p', t.cards_prev, 's', (select jsonb_agg(cards order by day) from per_day)),
        'badges', jsonb_build_object('v', t.badges_now, 'p', t.badges_prev, 's', (select jsonb_agg(badges order by day) from per_day))
      ),
      'charts', jsonb_build_object(
        'days', (select jsonb_agg(day order by day) from per_day),
        'active', (select jsonb_agg(active order by day) from per_day),
        'quizzes', (select jsonb_agg(quizzes order by day) from per_day),
        'joined', (select jsonb_agg(joined order by day) from per_day)
      )
    ) into v_part
    from tot t;
    if 'numbers' = any (v_w) then v_out := v_out || jsonb_build_object('numbers', v_part -> 'numbers'); end if;
    if 'charts' = any (v_w) then v_out := v_out || jsonb_build_object('charts', v_part -> 'charts'); end if;
  end if;

  -- Streaks (🔥 tile and "Do students come back?"): same rule as My Page —
  -- a day with a finished quiz or 10+ flashcards; alive if yesterday or today.
  if v_w && array['numbers', 'comeback'] then
    with days as (
      select s.user_id, (s.completed_at at time zone 'Asia/Tokyo')::date as d
      from public.quiz_sessions s
      where s.status = 'completed' and s.completed_at > now() - interval '400 days' and (v_all or s.user_id = any (v_ids))
      union
      select f.user_id, f.day from public.flashcard_days f
      where f.cards >= 10 and f.day > v_today - 400 and (v_all or f.user_id = any (v_ids))
    ),
    isl as (select user_id, d, d - (row_number() over (partition by user_id order by d))::int as grp from days),
    runs as (select user_id, max(d) as last_day, count(*)::int as len from isl group by user_id, grp),
    cur as (select user_id, max(len) filter (where last_day >= v_today - 1) as len from runs group by user_id)
    select jsonb_build_object('s3', count(*) filter (where len >= 3), 's7', count(*) filter (where len >= 7),
                              's30', count(*) filter (where len >= 30))
    into v_part from cur;
    if 'numbers' = any (v_w) then
      v_out := jsonb_set(v_out, '{numbers,streak}', jsonb_build_object('v', v_part -> 's3'));
    end if;
    if 'comeback' = any (v_w) then
      v_out := v_out || jsonb_build_object('comeback', v_part);
    end if;
  end if;

  -- Live activity: the latest 10 happenings (last 3 days) -------------------
  if 'live' = any (v_w) then
    select jsonb_build_object(
      'live', public._staff_live(v_uid, v_all, v_ids, now() - interval '3 days', null, null, 10),
      'studying_now', (select count(distinct u) from (
          select s.user_id as u from public.quiz_answers a join public.quiz_sessions s on s.id = a.session_id
          where a.answered_at > now() - interval '15 minutes' and (v_all or s.user_id = any (v_ids))
          union
          select f.user_id from public.flashcard_progress f
          where f.last_reviewed_at > now() - interval '15 minutes' and (v_all or f.user_id = any (v_ids))) z)
    ) into v_part;
    v_out := v_out || v_part;
  end if;

  -- Accuracy by level × type (at least the last 7 days) ---------------------
  if 'accuracy' = any (v_w) then
    select jsonb_build_object('accuracy', jsonb_build_object(
      'from', v_today - (greatest(p_days, 7) - 1),
      'cells', coalesce(jsonb_agg(jsonb_build_object('level', level, 'category', category, 'answered', n, 'correct', c)), '[]'::jsonb)))
    into v_part
    from (
      select a.level, a.category, count(*) as n, count(*) filter (where a.outcome = 'correct') as c
      from public.quiz_answers a join public.quiz_sessions s on s.id = a.session_id
      where a.answered_at >= ((v_today - (greatest(p_days, 7) - 1))::timestamp at time zone 'Asia/Tokyo')
        and a.outcome is not null and (v_all or s.user_id = any (v_ids))
      group by a.level, a.category
    ) g;
    v_out := v_out || v_part;
  end if;

  -- Questions to check: the lowest % correct (at least the last 30 days) ---
  if 'questions' = any (v_w) then
    select jsonb_build_object('questions', jsonb_build_object(
      'from', v_today - (greatest(p_days, 30) - 1),
      'min', case when v_all then 10 else 5 end,
      'items', coalesce(jsonb_agg(jsonb_build_object('id', id, 'level', level, 'category', category, 'type', qtype,
                                                     'prompt', prompt, 'answered', n, 'correct', c) order by c::numeric / n, n desc), '[]'::jsonb)))
    into v_part
    from (
      select a.question_id as id, max(a.level) as level, max(a.category) as category, max(a.question_type) as qtype,
             max(a.prompt) as prompt, count(*) as n, count(*) filter (where a.outcome = 'correct') as c
      from public.quiz_answers a join public.quiz_sessions s on s.id = a.session_id
      where a.answered_at >= ((v_today - (greatest(p_days, 30) - 1))::timestamp at time zone 'Asia/Tokyo')
        and a.outcome is not null and (v_all or s.user_id = any (v_ids))
      group by a.question_id
      having count(*) >= case when v_all then 10 else 5 end
      order by count(*) filter (where a.outcome = 'correct')::numeric / count(*), count(*) desc
      limit 5
    ) q;
    v_out := v_out || v_part;
  end if;

  -- Do new students come back? (joined in the last 90 days) -----------------
  if 'comeback' = any (v_w) then
    with c as (
      select p.id, (p.created_at at time zone 'Asia/Tokyo')::date as j
      from public.profiles p
      where p.role = 'student' and p.created_at > now() - interval '90 days' and (v_all or p.id = any (v_ids))
    )
    select jsonb_build_object(
      'next_day', jsonb_build_array(
        count(*) filter (where j <= v_today - 1 and exists (select 1 from public.daily_activity a where a.user_id = c.id and a.day = c.j + 1)),
        count(*) filter (where j <= v_today - 1)),
      'week', jsonb_build_array(
        count(*) filter (where j <= v_today - 7 and exists (select 1 from public.daily_activity a where a.user_id = c.id and a.day between c.j + 1 and c.j + 7)),
        count(*) filter (where j <= v_today - 7)),
      'month', jsonb_build_array(
        count(*) filter (where j <= v_today - 30 and exists (select 1 from public.daily_activity a where a.user_id = c.id and a.day >= c.j + 30)),
        count(*) filter (where j <= v_today - 30))
    ) into v_part from c;
    v_out := jsonb_set(v_out, '{comeback}', (v_out -> 'comeback') || v_part);
  end if;

  -- Where students are, and their interface language ------------------------
  if 'countries' = any (v_w) then
    with st as (
      select p.country_code, p.preferred_language from public.profiles p
      where (v_all and p.role = 'student') or p.id = any (v_ids)
    )
    select jsonb_build_object('countries', jsonb_build_object(
      'total', (select count(*) from st),
      'top', coalesce((select jsonb_agg(jsonb_build_object('code', country_code, 'n', n) order by n desc, country_code)
                       from (select country_code, count(*) as n from st where country_code is not null
                             group by country_code order by count(*) desc, country_code limit 6) t), '[]'::jsonb),
      'languages', coalesce((select jsonb_agg(jsonb_build_object('lang', preferred_language, 'n', n) order by n desc)
                             from (select preferred_language, count(*) as n from st group by preferred_language) l), '[]'::jsonb)))
    into v_part;
    v_out := v_out || v_part;
  end if;

  -- Goal levels ---------------------------------------------------------------
  if 'goals' = any (v_w) then
    select jsonb_build_object('goals', coalesce(jsonb_agg(jsonb_build_object('level', g, 'n', n)), '[]'::jsonb))
    into v_part
    from (
      select coalesce(p.goal_level, 'none') as g, count(*) as n from public.profiles p
      where (v_all and p.role = 'student') or p.id = any (v_ids)
      group by 1
    ) x;
    v_out := v_out || v_part;
  end if;

  -- Top students of the period (credits earned) ------------------------------
  if 'top' = any (v_w) then
    select jsonb_build_object('top', coalesce(jsonb_agg(jsonb_build_object('username', p.username, 'role', p.role,
                                                                        'role_name', r.name, 'credits', t.n) order by t.n desc, p.username), '[]'::jsonb))
    into v_part
    from (
      select ct.user_id, sum(ct.lifetime_delta)::int as n
      from public.credit_transactions ct
      where ct.created_at >= v_from_ts and ct.lifetime_delta > 0 and (v_all or ct.user_id = any (v_ids))
      group by ct.user_id
      order by sum(ct.lifetime_delta) desc
      limit 5
    ) t
    join public.profiles p on p.id = t.user_id
    left join public.roles r on r.key = p.role;
    v_out := v_out || v_part;
  end if;

  -- Needs attention -----------------------------------------------------------
  if 'attention' = any (v_w) then
    select jsonb_build_object('attention', jsonb_build_object(
      -- active the week before, not in the last 7 days
      'inactive', (select count(*) from (
          select a.user_id from public.daily_activity a
          where a.day between v_today - 13 and v_today - 7 and (v_all or a.user_id = any (v_ids))
          group by a.user_id
          having not exists (select 1 from public.daily_activity b where b.user_id = a.user_id and b.day > v_today - 7)) z),
      'suspended', case when v_all then (select count(*) from public.profiles p where p.status = 'suspended') end,
      'exam', (select jsonb_build_object('date', e.exam_date, 'days', e.exam_date - v_today)
               from public.jlpt_exams e where e.exam_date >= v_today order by e.exam_date limit 1),
      'popups', case when v_all then coalesce((
          select jsonb_agg(jsonb_build_object('title', coalesce(nullif(a.title, ''), left(a.message, 40)),
                   'seen', (select count(distinct r.user_id) from public.popup_receipts r where r.announcement_id = a.id and r.shown_at is not null),
                   'closed', (select count(distinct r.user_id) from public.popup_receipts r where r.announcement_id = a.id and r.closed_at is not null)))
          from (select * from public.popup_announcements a
                where a.status = 'published' and (a.starts_at is null or a.starts_at <= now()) and (a.ends_at is null or a.ends_at > now())
                order by a.created_at desc limit 2) a), '[]'::jsonb) end,
      'events', coalesce((
          select jsonb_agg(jsonb_build_object('title', e.title, 'ok',
                   (select count(*) from public.event_confirmations c where c.event_id = e.id and (v_all or c.user_id = any (v_ids))))
                 order by e.created_at desc)
          from (select * from public.events e
                where e.status = 'published' and e.requires_confirmation and (v_all or e.created_by = v_uid)
                order by e.created_at desc limit 2) e), '[]'::jsonb)
    )) into v_part;
    v_out := v_out || v_part;
  end if;

  -- Question bank ---------------------------------------------------------------
  if 'bank' = any (v_w) then
    select jsonb_build_object('bank', jsonb_build_object(
      'cells', coalesce((select jsonb_agg(jsonb_build_object('level', q.level, 'category', q.category, 'n', q.n))
                         from (select level, category, count(*) as n from public.questions where is_active group by level, category) q), '[]'::jsonb),
      'updated_at', (select max(l.created_at) from public.admin_logs l where l.action = 'import_questions')))
    into v_part;
    v_out := v_out || v_part;
  end if;

  -- Credits & badges (admin only) -----------------------------------------------
  if 'credits' = any (v_w) and v_all then
    select jsonb_build_object('credits', jsonb_build_object(
      'earned', coalesce((select sum(ct.spendable_delta) from public.credit_transactions ct where ct.created_at >= v_from_ts and ct.spendable_delta > 0), 0),
      'penalties', coalesce((select sum(ct.spendable_delta) from public.credit_transactions ct where ct.created_at >= v_from_ts and ct.spendable_delta < 0), 0),
      'kinds', coalesce((select jsonb_agg(jsonb_build_object('kind', k.kind, 'n', k.n) order by k.n desc)
                         from (select ct.kind, sum(ct.spendable_delta)::int as n from public.credit_transactions ct
                               where ct.created_at >= v_from_ts group by ct.kind order by abs(sum(ct.spendable_delta)) desc limit 4) k), '[]'::jsonb),
      'badges', (select count(*) from public.badge_awards b where b.earned_at >= v_from_ts and not b.silent and b.badge_id <> '_baseline'),
      'top_badges', coalesce((select jsonb_agg(jsonb_build_object('badge', t.badge_id, 'n', t.n) order by t.n desc)
                              from (select b.badge_id, count(*) as n from public.badge_awards b
                                    where b.earned_at >= v_from_ts and not b.silent and b.badge_id <> '_baseline'
                                    group by b.badge_id order by count(*) desc, b.badge_id limit 3) t), '[]'::jsonb)))
    into v_part;
    v_out := v_out || v_part;
  end if;

  -- Admin log (admin only) --------------------------------------------------------
  if 'adminlog' = any (v_w) and v_all then
    select jsonb_build_object('adminlog', coalesce(jsonb_agg(jsonb_build_object(
             'at', l.created_at, 'username', l.admin_username, 'role', p.role, 'role_name', r.name,
             'action', l.action, 'target', l.target_username) order by l.created_at desc), '[]'::jsonb))
    into v_part
    from (select * from public.admin_logs order by created_at desc limit 8) l
    left join public.profiles p on p.id = l.admin_id
    left join public.roles r on r.key = p.role;
    v_out := v_out || v_part;
  end if;

  return v_out;
end;
$$;

-- "See all" page of Live activity: everything in the last 1 / 7 / 30 days,
-- newest first, 50 at a time (p_before = the time of the last one shown),
-- optionally one kind (quiz, badge, joined, cards, ok). Same people rule as
-- the dashboard, and only for roles whose dashboard has the Live box.
create or replace function public.staff_activity(
  p_days int default 7, p_kind text default null, p_before timestamptz default null, p_view_as text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_real text;
  v_role text;
  v_all boolean;
  v_ids uuid[] := '{}';
  v_items jsonb;
  v_limit int := 50;
begin
  if p_days is null or p_days not in (1, 7, 30) or (p_kind is not null and p_kind not in ('quiz', 'badge', 'joined', 'cards', 'ok')) then
    raise exception 'invalid_request';
  end if;
  select p.role into v_real from public.profiles p where p.id = v_uid;
  v_role := v_real;
  if p_view_as is not null then
    if v_real <> 'admin' then
      raise exception 'admin_only';
    end if;
    if not exists (select 1 from public.roles r where r.key = p_view_as) then
      raise exception 'invalid_role';
    end if;
    v_role := p_view_as;
  end if;
  if not ('live' = any (public._dashboard_enabled(v_role))) then
    raise exception 'not_allowed';
  end if;
  v_all := v_role = 'admin' and v_real = 'admin';
  if not v_all then
    select coalesce(array_agg(distinct m.student_id), '{}') into v_ids
    from public.class_members m join public.classes c on c.id = m.class_id
    where c.teacher_id = v_uid;
  end if;

  v_items := public._staff_live(v_uid, v_all, v_ids,
    (public.tokyo_today() - (p_days - 1))::timestamp at time zone 'Asia/Tokyo', p_before, p_kind, v_limit + 1);
  return jsonb_build_object(
    'role', v_role,
    'role_name', (select r.name from public.roles r where r.key = v_role),
    'preview', p_view_as is not null,
    'scope', case when v_all then 'all' else 'classes' end,
    'days', p_days,
    'kind', p_kind,
    'items', coalesce((select jsonb_agg(e order by n) from jsonb_array_elements(v_items) with ordinality a(e, n) where n <= v_limit), '[]'::jsonb),
    'has_more', jsonb_array_length(v_items) > v_limit,
    'generated_at', now()
  );
end;
$$;

revoke all on function public.staff_activity(int, text, timestamptz, text) from public, anon;
grant execute on function public.staff_activity(int, text, timestamptz, text) to authenticated;

revoke all on function public.staff_dashboard(int, text) from public, anon;
revoke all on function public.admin_dashboard_settings() from public, anon;
revoke all on function public.admin_set_dashboard_widgets(jsonb) from public, anon;
grant execute on function public.staff_dashboard(int, text) to authenticated;
grant execute on function public.admin_dashboard_settings() to authenticated;
grant execute on function public.admin_set_dashboard_widgets(jsonb) to authenticated;

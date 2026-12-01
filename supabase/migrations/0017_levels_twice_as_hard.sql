-- =====================================================================
-- 0017: Levels twice as hard — and nobody goes down (owner, Dec 2026)
-- =====================================================================
-- 1. Every growth level needs DOUBLE the lifetime credits it needs today
--    (Level 2: 50 → 100, Level 10: 1,170 → 2,340, Master: 9,570 → 19,140
--    with the starting numbers). Done once: running this file again does
--    not double them again.
-- 2. Nobody goes down. Just before the numbers change, each student's
--    current level is saved as their "level floor"; they keep at least that
--    level and climb again once they have enough credits for the next one.
-- 3. The same protection now applies whenever an admin changes the levels
--    in Admin → Growth levels (the preview shows it too), so the site's
--    promise "your level never goes down" stays true.
--
-- Safe to run more than once. Does not delete or change any credits.

-- ---------------------------------------------------------------------
-- Level floors (one row per student whose level was protected)
-- ---------------------------------------------------------------------
create table if not exists public.growth_level_floors (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  level int not null check (level >= 1),
  -- lifetime credits when the floor was saved: the progress bar to the
  -- next level starts from here (instead of from a threshold they are below)
  credits int not null default 0 check (credits >= 0),
  set_at timestamptz not null default now()
);
alter table public.growth_level_floors enable row level security;
revoke all on public.growth_level_floors from anon, authenticated;

-- Marks when the one-time doubling below has been done.
alter table public.platform_settings add column if not exists growth_levels_doubled_at timestamptz;

-- ---------------------------------------------------------------------
-- A student's growth level: from their credits, but never below their floor
-- ---------------------------------------------------------------------
create or replace function public.growth_for_user(p_user uuid, p_credits int)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_g jsonb := public.growth_for_credits(p_credits);
  v_floor public.growth_level_floors;
  v_cur public.growth_levels;
  v_next public.growth_levels;
begin
  select * into v_floor from public.growth_level_floors where user_id = p_user;
  if not found or v_floor.level < (v_g ->> 'level')::int then
    return v_g;
  end if;
  -- the floor level (or the top level, if levels were removed since)
  select * into v_cur from public.growth_levels where level <= v_floor.level order by level desc limit 1;
  if not found then
    return v_g;
  end if;
  select * into v_next from public.growth_levels where level > v_cur.level order by level limit 1;
  return v_g || jsonb_build_object(
    'level', v_cur.level,
    'name', v_cur.name,
    'current_min', least(v_floor.credits, v_cur.min_lifetime_credits),
    'next_level', v_next.level,
    'next_name', v_next.name,
    'next_min', v_next.min_lifetime_credits
  );
end;
$$;

-- Saves everyone's current level as their floor (only ever raises a floor).
create or replace function public._raise_growth_floors()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_n int;
begin
  insert into public.growth_level_floors as f (user_id, level, credits)
  select p.id, (x.g ->> 'level')::int, c.lifetime
  from public.profiles p
  cross join lateral public.credit_totals(p.id) c
  cross join lateral (select public.growth_for_user(p.id, c.lifetime) as g) x
  where (x.g ->> 'level')::int > 1
  on conflict (user_id) do update
    set level = excluded.level, credits = excluded.credits, set_at = now()
    where f.level < excluded.level;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

revoke all on function public.growth_for_user(uuid, int) from public, anon, authenticated;
revoke all on function public._raise_growth_floors() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Admin → Growth levels: the preview and the save keep everyone's level
-- ---------------------------------------------------------------------
create or replace function public.admin_preview_growth_levels(p_levels jsonb)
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
    select c.lifetime, (public.growth_for_user(p.id, c.lifetime) ->> 'level')::int as now_level
    from public.profiles p cross join lateral public.credit_totals(p.id) c
  ),
  placed as (
    -- the level from the new numbers, but never below today's level
    -- (and at most the new top level)
    select least((select max(lv.level) from lv),
                 greatest(st.now_level, (select max(lv.level) from lv where lv.min_c <= st.lifetime))) as level
    from st
  )
  select lv.level, lv.name, lv.min_c, (select count(*) from placed where placed.level = lv.level)
  from lv order by lv.level;
end;
$$;

create or replace function public.admin_save_growth_levels(p_levels jsonb, p_mark_confirmed boolean default false)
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
  -- nobody goes down: save everyone's level before the numbers change
  perform public._raise_growth_floors();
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

-- ---------------------------------------------------------------------
-- Everywhere a level is shown, use growth_for_user (credits + floor).
-- These are the latest versions of the functions (0001, 0005, 0007,
-- 0012), unchanged except for that one call.
-- ---------------------------------------------------------------------
create or replace function public.my_summary()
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
  v_bonus int;
begin
  select * into v_p from public.profiles where id = v_uid;
  select spendable, lifetime into v_spend, v_life from public.credit_totals(v_uid);
  v_bonus := coalesce((
    select spendable_delta from public.credit_transactions
    where idempotency_key = 'daily:' || v_uid || ':' || public.tokyo_today()
  ), 0);
  return jsonb_build_object(
    'username', v_p.username,
    'first_name', v_p.first_name,
    'role', v_p.role,
    'show_in_community', v_p.show_in_community,
    'preferred_language', v_p.preferred_language,
    'joined_at', v_p.created_at,
    'spendable_credits', v_spend,
    'growth', public.growth_for_user(v_uid, v_life),
    'daily_bonus_today', v_bonus,
    'daily_bonus_unseen', case
      when v_bonus > 0 and exists (
        select 1 from public.daily_activity
        where user_id = v_uid and day = public.tokyo_today() and bonus_seen_at is null
      ) then v_bonus else 0 end,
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

create or replace function public.get_public_profile(p_username text)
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
      'growth', public.growth_for_user(v_p.id, v_life) - 'lifetime_credits' - 'current_min' - 'next_min',
      'growth_percent', (
        select case
          when (g ->> 'next_min') is null then 100
          else least(100, greatest(0, round(100.0 * (v_life - (g ->> 'current_min')::int)
               / nullif((g ->> 'next_min')::int - (g ->> 'current_min')::int, 0))))
        end
        from (select public.growth_for_user(v_p.id, v_life) as g) x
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

create or replace function public.admin_get_student(p_user uuid)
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
    'spendable_credits', v_spend, 'growth', public.growth_for_user(p_user, v_life),
    'notebook_count', (select count(*) from public.notebook_entries where user_id = p_user)
  );
end;
$$;

create or replace function public.teacher_class_students(p_class uuid)
returns table (
  student_id uuid, username text, first_name text, last_name text, email text, status text,
  level int, level_name text, spendable_credits int, lifetime_credits int,
  completed_quizzes bigint, average_percent numeric, last_quiz_at timestamptz, joined_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._require_class_owner(p_class);
  return query
  select p.id, p.username, p.first_name, p.last_name, u.email::text, p.status,
         (g ->> 'level')::int, g ->> 'name', c.spendable, c.lifetime,
         (select count(*) from public.quiz_sessions s
           where s.user_id = p.id and s.status = 'completed' and s.mode = 'standard'),
         (select round(avg(100.0 * s.correct_count / nullif(s.question_count, 0)), 1) from public.quiz_sessions s
           where s.user_id = p.id and s.status = 'completed' and s.mode = 'standard'),
         (select max(s.completed_at) from public.quiz_sessions s
           where s.user_id = p.id and s.status = 'completed' and s.mode = 'standard'),
         m.joined_at
  from public.class_members m
  join public.profiles p on p.id = m.student_id
  join auth.users u on u.id = p.id
  cross join lateral public.credit_totals(p.id) c
  cross join lateral (select public.growth_for_user(p.id, c.lifetime) as g) gl
  where m.class_id = p_class
  order by p.last_name, p.first_name, p.username;
end;
$$;

create or replace function public.teacher_get_student(p_student uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_teacher();
  v_p public.profiles;
  v_spend int;
  v_life int;
begin
  if not (public.teaches(p_student) or public.is_admin()) then
    raise exception 'student_not_found';
  end if;
  select * into v_p from public.profiles where id = p_student;
  if not found then
    raise exception 'student_not_found';
  end if;
  select spendable, lifetime into v_spend, v_life from public.credit_totals(p_student);
  return jsonb_build_object(
    'id', v_p.id, 'username', v_p.username, 'first_name', v_p.first_name, 'last_name', v_p.last_name,
    'email', (select email from auth.users where id = p_student),
    'status', v_p.status, 'joined_at', v_p.created_at,
    'spendable_credits', v_spend,
    'growth', public.growth_for_user(p_student, v_life),
    'notebook_count', (select count(*) from public.notebook_entries where user_id = p_student),
    'classes', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.name)
      from public.class_members m join public.classes c on c.id = m.class_id
      where m.student_id = p_student and (c.teacher_id = v_uid or public.is_admin())
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public._current_level(p_user uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select (public.growth_for_user(p_user, c.lifetime) ->> 'level')::int from public.credit_totals(p_user) c;
$$;

-- ---------------------------------------------------------------------
-- The one-time change: save everyone's level, then double every level
-- ---------------------------------------------------------------------
insert into public.platform_settings (id) values (true) on conflict (id) do nothing;

do $$
declare
  v_done timestamptz;
  v_old jsonb;
  v_new jsonb;
  v_kept int;
begin
  select growth_levels_doubled_at into v_done from public.platform_settings where id;
  if v_done is not null then
    raise notice 'Levels were already made twice as hard on % — nothing changed.', v_done;
    return;
  end if;
  v_kept := public._raise_growth_floors();
  select jsonb_agg(to_jsonb(g) order by level) into v_old from public.growth_levels g;
  update public.growth_levels set min_lifetime_credits = min_lifetime_credits * 2;
  select jsonb_agg(to_jsonb(g) order by level) into v_new from public.growth_levels g;
  update public.platform_settings set growth_levels_doubled_at = now(), updated_at = now() where id;
  insert into public.admin_logs (admin_username, action, reason, details)
  values ('SQL Editor', 'update_growth_levels', 'Levels made twice as hard (0017); every student kept their level',
          jsonb_build_object('old', v_old, 'new', v_new, 'levels_saved', v_kept));
  raise notice 'Done: every level now needs double the credits; % students keep their current level.', v_kept;
end $$;

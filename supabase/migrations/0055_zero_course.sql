-- =====================================================================
-- 0055: Japanese Zero Course (owner, Dec 2026)
-- =====================================================================
-- A beginner course with Gakuzen Sensei: 50 short lessons on a lesson map
-- (hiragana, katakana, first words, numbers and time, first kanji, first
-- sentences, graduation). The lessons themselves live in the app; the
-- database keeps each learner's stars and gives the credits.
--
-- * zero_progress: one row per learner and lesson (best stars, tries,
--   when it was first passed). A lesson opens when the one before it is
--   passed. Passing = at most half of the answers wrong; 3 stars = no
--   mistakes, 2 stars = 1-2 mistakes, 1 star = passed.
-- * Credits only the FIRST time a lesson is passed (no farming): +2 for a
--   lesson, +5 for a review test, +20 for the graduation test (admin can
--   change these, or switch the course off, in zero_settings).
-- * zero_settings.max_lesson = how many lessons the app has so far
--   (part 1 of the build: 21). Lessons above it can't be finished yet.
-- * profiles.start_path: the answer on the sign-up form ("zero" = new to
--   Japanese, "jlpt" = studying for the JLPT). Existing accounts stay
--   empty (they count as JLPT learners). Changeable in Settings.
-- * Teachers see their own class (read-only), the admin sees everyone plus
--   a summary (started, where people stop, graduated, sign-up choices).
-- * Badges: Hiragana Master (lesson 13), Katakana Master (21), Kanji
--   Starter (42), Zero Course Graduate (50), through get_badge_extras.
--
-- Needs 0001, 0005, 0007, 0032, 0045, 0046. Safe to run more than once.
-- No existing data changed (one new empty column on profiles).

-- 1. Sign-up choice -----------------------------------------------------
alter table public.profiles add column if not exists start_path text
  check (start_path is null or start_path in ('zero', 'jlpt'));

-- Same as in 0007, plus the sign-up choice (start_path).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_first text := coalesce(new.raw_user_meta_data ->> 'first_name', '');
  v_last text := coalesce(new.raw_user_meta_data ->> 'last_name', '');
  v_country text := upper(nullif(trim(coalesce(new.raw_user_meta_data ->> 'country_code', '')), ''));
  v_ref text := upper(trim(coalesce(new.raw_user_meta_data ->> 'referral_code', '')));
  v_via text := case when new.raw_user_meta_data ->> 'referral_via' = 'link' then 'link' else 'code' end;
  v_path text := new.raw_user_meta_data ->> 'start_path';
  v_referrer uuid;
begin
  if v_country is not null and not exists (select 1 from public.countries where code = v_country) then
    v_country := null;
  end if;
  if v_path is null or v_path not in ('zero', 'jlpt') then
    v_path := null;
  end if;
  insert into public.profiles (id, username, first_name, last_name, country_code, start_path)
  values (new.id, public.generate_username(v_first, v_last), left(v_first, 100), left(v_last, 100), v_country, v_path);

  if v_ref <> '' then
    select id into v_referrer from public.profiles where referral_code = v_ref;
    if v_referrer is not null and v_referrer <> new.id then
      insert into public.referrals (referred_id, referrer_id, via, code_used)
      values (new.id, v_referrer, v_via, v_ref)
      on conflict (referred_id) do nothing;
    end if;
  end if;
  return new;
end;
$$;

-- 2. Settings and progress ----------------------------------------------
create table if not exists public.zero_settings (
  id boolean primary key default true check (id),
  enabled boolean not null default true,
  max_lesson int not null default 21 check (max_lesson between 1 and 50),
  credits_lesson int not null default 2 check (credits_lesson between 0 and 1000),
  credits_review int not null default 5 check (credits_review between 0 and 1000),
  credits_grad int not null default 20 check (credits_grad between 0 and 1000),
  updated_at timestamptz not null default now()
);
insert into public.zero_settings (id) values (true) on conflict (id) do nothing;

create table if not exists public.zero_progress (
  user_id uuid not null references public.profiles (id) on delete cascade,
  lesson int not null check (lesson between 1 and 50),
  best_stars int not null default 0 check (best_stars between 0 and 3),
  tries int not null default 0,
  passed_at timestamptz,
  last_at timestamptz not null default now(),
  primary key (user_id, lesson)
);
create index if not exists zero_progress_lesson_idx on public.zero_progress (lesson) where passed_at is not null;

alter table public.zero_settings enable row level security;
alter table public.zero_progress enable row level security;
revoke all on public.zero_settings, public.zero_progress from anon, authenticated;

alter table public.credit_transactions drop constraint if exists credit_transactions_kind_check;
alter table public.credit_transactions add constraint credit_transactions_kind_check check (kind in (
  'quiz_correct', 'quiz_wrong', 'quiz_skip', 'quiz_timeout',
  'daily_login', 'admin_add', 'admin_deduct', 'game', 'aquarium', 'species', 'daily_goals', 'coupon',
  'zero_course'
));

/** The kind of a lesson: review tests end each part, 50 is the graduation test. */
create or replace function public._zero_kind(p_lesson int)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_lesson = 50 then 'grad'
              when p_lesson in (13, 21, 28, 35, 42, 49) then 'review'
              else 'lesson' end;
$$;

/** How many lessons a learner has passed (in a row from lesson 1 is not
 *  needed: a lesson can only be passed after the one before it). */
create or replace function public._zero_passed(p_user uuid)
returns int
language sql
stable
set search_path = ''
as $$
  select count(*)::int from public.zero_progress where user_id = p_user and passed_at is not null;
$$;

/** The learner's course page: settings, sign-up choice and every lesson tried. */
create or replace function public.my_zero_progress()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  s public.zero_settings;
begin
  select * into s from public.zero_settings where id;
  return jsonb_build_object(
    'enabled', coalesce(s.enabled, true),
    'max_lesson', coalesce(s.max_lesson, 21),
    'credits', jsonb_build_object('lesson', coalesce(s.credits_lesson, 2), 'review', coalesce(s.credits_review, 5), 'grad', coalesce(s.credits_grad, 20)),
    'start_path', (select start_path from public.profiles where id = v_me),
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object('lesson', lesson, 'stars', best_stars, 'passed', passed_at is not null, 'tries', tries) order by lesson)
      from public.zero_progress where user_id = v_me
    ), '[]'::jsonb)
  );
end;
$$;

/** Finish a lesson: p_total questions, p_correct right. Returns the stars,
 *  whether it was passed, the credits given (first pass only) and the new
 *  balance. A lesson must be open (lesson 1, or the one before passed). */
create or replace function public.zero_complete(p_lesson int, p_correct int, p_total int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
  s public.zero_settings;
  v_wrong int;
  v_pass boolean;
  v_stars int;
  v_row public.zero_progress;
  v_first boolean := false;
  v_credits int := 0;
  v_kind text;
begin
  select * into s from public.zero_settings where id;
  if not coalesce(s.enabled, true) then
    raise exception 'zero_closed';
  end if;
  if p_lesson is null or p_lesson < 1 or p_lesson > coalesce(s.max_lesson, 21) then
    raise exception 'zero_bad_lesson';
  end if;
  if p_total is null or p_total < 4 or p_total > 40 or p_correct is null or p_correct < 0 or p_correct > p_total then
    raise exception 'zero_bad_score';
  end if;
  perform 1 from public.profiles where id = v_me for update;
  if p_lesson > 1 and not exists (
    select 1 from public.zero_progress where user_id = v_me and lesson = p_lesson - 1 and passed_at is not null
  ) then
    raise exception 'zero_locked';
  end if;

  v_wrong := p_total - p_correct;
  v_pass := v_wrong * 2 <= p_total;
  v_stars := case when not v_pass then 0 when v_wrong = 0 then 3 when v_wrong <= 2 then 2 else 1 end;

  select * into v_row from public.zero_progress where user_id = v_me and lesson = p_lesson;
  v_first := v_pass and (v_row.passed_at is null);

  insert into public.zero_progress (user_id, lesson, best_stars, tries, passed_at, last_at)
  values (v_me, p_lesson, v_stars, 1, case when v_pass then now() end, now())
  on conflict (user_id, lesson) do update set
    best_stars = greatest(public.zero_progress.best_stars, excluded.best_stars),
    tries = public.zero_progress.tries + 1,
    passed_at = coalesce(public.zero_progress.passed_at, excluded.passed_at),
    last_at = now()
  returning * into v_row;

  if v_first then
    v_kind := public._zero_kind(p_lesson);
    v_credits := case v_kind when 'grad' then coalesce(s.credits_grad, 20)
                             when 'review' then coalesce(s.credits_review, 5)
                             else coalesce(s.credits_lesson, 2) end;
    if v_credits > 0 then
      insert into public.credit_transactions (user_id, spendable_delta, lifetime_delta, kind, reason, source, idempotency_key)
      values (v_me, v_credits, v_credits, 'zero_course', 'Zero Course lesson ' || p_lesson, 'zero:' || p_lesson,
              'zero:' || v_me || ':' || p_lesson)
      on conflict do nothing;
      if not found then
        v_credits := 0;
      end if;
    end if;
  end if;

  return jsonb_build_object(
    'passed', v_pass,
    'stars', v_stars,
    'best', v_row.best_stars,
    'first', v_first,
    'credits', v_credits,
    'passed_count', public._zero_passed(v_me),
    'balance', (select spendable from public.credit_totals(v_me))
  );
end;
$$;

/** The sign-up choice, changeable in Settings ('zero' or 'jlpt'). */
create or replace function public.set_start_path(p_path text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := public.require_active_user();
begin
  if p_path is null or p_path not in ('zero', 'jlpt') then
    raise exception 'bad_start_path';
  end if;
  update public.profiles set start_path = p_path where id = v_me;
  return p_path;
end;
$$;

-- 3. Teachers: their own class, read-only -------------------------------
create or replace function public.teacher_class_zero(p_class uuid)
returns table (student_id uuid, passed int, stars int, last_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public._require_class_owner(p_class);
  return query
  select m.student_id,
         (select count(*)::int from public.zero_progress z where z.user_id = m.student_id and z.passed_at is not null),
         (select coalesce(sum(z.best_stars), 0)::int from public.zero_progress z where z.user_id = m.student_id),
         (select max(z.last_at) from public.zero_progress z where z.user_id = m.student_id)
  from public.class_members m
  where m.class_id = p_class;
end;
$$;

-- 4. Admin: summary, everyone's progress, settings ----------------------
create or replace function public.admin_zero_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'settings', (select to_jsonb(s) - 'id' from public.zero_settings s where id),
    'started', (select count(distinct user_id) from public.zero_progress),
    'graduated', (select count(*) from public.zero_progress where lesson = 50 and passed_at is not null),
    'signups', jsonb_build_object(
      'zero', (select count(*) from public.profiles where start_path = 'zero'),
      'jlpt', (select count(*) from public.profiles where start_path = 'jlpt'),
      'none', (select count(*) from public.profiles where start_path is null)
    ),
    -- per lesson: how many passed it, and how many are stuck on it
    -- (tried it, not passed yet)
    'lessons', coalesce((
      select jsonb_agg(jsonb_build_object('lesson', l, 'passed', passed, 'stuck', stuck) order by l)
      from (
        select g.l,
               (select count(*) from public.zero_progress z where z.lesson = g.l and z.passed_at is not null) as passed,
               (select count(*) from public.zero_progress z where z.lesson = g.l and z.passed_at is null) as stuck
        from generate_series(1, 50) as g(l)
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

create or replace function public.admin_zero_students(p_search text default null, p_limit int default 100)
returns table (student_id uuid, username text, first_name text, last_name text, start_path text,
               passed int, stars int, last_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_q text := nullif(lower(btrim(coalesce(p_search, ''))), '');
begin
  perform public.require_admin();
  return query
  select p.id, p.username, p.first_name, p.last_name, p.start_path,
         count(*) filter (where z.passed_at is not null)::int,
         coalesce(sum(z.best_stars), 0)::int,
         max(z.last_at)
  from public.zero_progress z
  join public.profiles p on p.id = z.user_id
  where v_q is null or p.username like '%' || v_q || '%'
     or lower(p.first_name || ' ' || p.last_name) like '%' || v_q || '%'
  group by p.id
  order by max(z.last_at) desc
  limit greatest(1, least(coalesce(p_limit, 100), 500));
end;
$$;

create or replace function public.admin_zero_save_settings(p_enabled boolean, p_lesson int, p_review int, p_grad int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  if p_lesson is null or p_review is null or p_grad is null
     or p_lesson not between 0 and 1000 or p_review not between 0 and 1000 or p_grad not between 0 and 1000 then
    raise exception 'zero_bad_credits';
  end if;
  update public.zero_settings
     set enabled = coalesce(p_enabled, true), credits_lesson = p_lesson, credits_review = p_review,
         credits_grad = p_grad, updated_at = now()
   where id;
  return (select to_jsonb(s) - 'id' from public.zero_settings s where id);
end;
$$;

-- 5. Badges: same as in 0032, plus 'zero' -------------------------------
create or replace function public.get_badge_extras(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
begin
  perform public.require_active_user();
  select id into v_uid from public.profiles where username = lower(btrim(coalesce(p_username, ''))) and status = 'active';
  if v_uid is null then
    return null;
  end if;
  return jsonb_build_object(
    'fish', (
      select jsonb_build_object('count', count(*), 'kg', coalesce(sum(kg), 0), 'golden', count(*) filter (where golden))
      from public.fishing_catches where user_id = v_uid
    ) || jsonb_build_object('top_weeks', (
      with w as (
        select date_trunc('week', c.caught_at at time zone 'Asia/Tokyo') as wk, c.user_id, sum(c.kg) as kg, max(c.caught_at) as last_at
        from public.fishing_catches c
        join public.profiles p on p.id = c.user_id and p.status = 'active' and (p.show_in_community or p.id = v_uid)
        group by 1, 2
      ), r as (
        select wk, user_id, rank() over (partition by wk order by kg desc, last_at) as rk from w
      )
      select count(*) from r where user_id = v_uid and rk = 1
    )),
    'aquarium', (
      select jsonb_build_object(
        'added', count(*),
        'strongest', coalesce(max(feeds), 0),
        'longest_days', coalesce(floor(max(extract(epoch from (least(fed_until, now()) - added_at))) / 86400), 0)
      )
      from public.aquarium_fish where user_id = v_uid
    ) || jsonb_build_object('most_alive', (
      select coalesce(max(alive), 0) from (
        select sum(d) over (order by t, d desc) as alive
        from (
          select added_at as t, 1 as d from public.aquarium_fish where user_id = v_uid
          union all
          select fed_until, -1 from public.aquarium_fish where user_id = v_uid and fed_until <= now()
        ) e
      ) x
    )),
    'battle', jsonb_build_object(
      'played', (select count(*) from public.fishing_battles where status = 'finished' and (inviter = v_uid or invitee = v_uid)),
      'wins', (select count(*) from public.fishing_battles where status = 'finished' and winner = v_uid)
    ),
    'friends', (
      select count(*) from public.friendships f
      where f.status = 'accepted' and (f.requester = v_uid or f.addressee = v_uid)
    ),
    'cards', (
      with d as (select day from public.flashcard_days where user_id = v_uid and cards > 0),
      runs as (select count(*) as len from (select day, day - (row_number() over (order by day))::int as grp from d) g group by grp)
      select jsonb_build_object(
        'reviewed', (select coalesce(sum(cards), 0) from public.flashcard_days where user_id = v_uid),
        'best_streak', coalesce((select max(len) from runs), 0)
      )
    ),
    'zero', (
      select jsonb_build_object(
        'passed', count(*),
        'hira', bool_or(lesson = 13),
        'kata', bool_or(lesson = 21),
        'kanji', bool_or(lesson = 42),
        'grad', bool_or(lesson = 50)
      )
      from public.zero_progress where user_id = v_uid and passed_at is not null
    )
  );
end;
$$;

revoke all on function public._zero_kind(int), public._zero_passed(uuid) from public, anon, authenticated;
revoke all on function public.my_zero_progress(), public.zero_complete(int, int, int), public.set_start_path(text),
  public.teacher_class_zero(uuid), public.admin_zero_overview(), public.admin_zero_students(text, int),
  public.admin_zero_save_settings(boolean, int, int, int), public.get_badge_extras(text) from public, anon;
grant execute on function public.my_zero_progress(), public.zero_complete(int, int, int), public.set_start_path(text),
  public.teacher_class_zero(uuid), public.admin_zero_overview(), public.admin_zero_students(text, int),
  public.admin_zero_save_settings(boolean, int, int, int), public.get_badge_extras(text) to authenticated;

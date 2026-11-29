-- =====================================================================
-- Gakuzen — My Page extras: JLPT goal, short bio, accuracy per level
--
-- profiles: goal_level (N5–N1) + goal_date (the exam the student aims for),
--           bio (up to 160 characters).
-- set_my_profile_extras(...): saves them (own account only, checked).
-- get_profile_extras(username): those fields plus answered/correct
--   counts per JLPT level and per category (normal quizzes only), for the
--   progress rings and badges on My Page. Logged-in users only, like the
--   rest of the public profile — no scores of single quizzes, no credits.
--
-- Safe to run more than once. If an earlier draft of this file (with
-- avatars) was already run, the first lines remove the avatar parts.
--
-- HOW TO RUN: Supabase → SQL Editor → New query → paste → Run (after 0001–0008).
-- =====================================================================

drop function if exists public.set_my_profile_extras(text, text, text, date, text);
drop function if exists public._avatar_emojis();
alter table public.profiles
  drop column if exists avatar_emoji,
  drop column if exists avatar_color;

alter table public.profiles
  add column if not exists goal_level text check (goal_level is null or goal_level in ('N1', 'N2', 'N3', 'N4', 'N5')),
  add column if not exists goal_date date,
  add column if not exists bio text check (bio is null or length(bio) <= 160);

create or replace function public.set_my_profile_extras(p_goal_level text, p_goal_date date, p_bio text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_bio text := nullif(trim(regexp_replace(coalesce(p_bio, ''), '\s+', ' ', 'g')), '');
begin
  if p_goal_level is not null and p_goal_level not in ('N1', 'N2', 'N3', 'N4', 'N5') then
    raise exception 'invalid_goal';
  end if;
  if p_goal_date is not null and (p_goal_date < public.tokyo_today() - 1 or p_goal_date > public.tokyo_today() + 1100) then
    raise exception 'invalid_goal';
  end if;
  if length(coalesce(v_bio, '')) > 160 then
    raise exception 'bio_too_long';
  end if;
  update public.profiles
  set goal_level = p_goal_level,
      goal_date = case when p_goal_level is null then null else p_goal_date end,
      bio = v_bio
  where id = v_uid;
end;
$$;

create or replace function public.get_profile_extras(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_p public.profiles;
begin
  perform public.require_active_user();
  select * into v_p from public.profiles where username = lower(p_username) and status = 'active';
  if not found then
    return null;
  end if;
  return (
    with ans as (
      select coalesce(a.level, s.scope) as lvl, a.category as cat, a.outcome
      from public.quiz_answers a
      join public.quiz_sessions s on s.id = a.session_id
      where s.user_id = v_p.id and s.mode = 'standard' and a.outcome is not null
    )
    select jsonb_build_object(
      'goal_level', v_p.goal_level,
      'goal_date', v_p.goal_date,
      'bio', v_p.bio,
      'levels', coalesce((
        select jsonb_object_agg(lvl, jsonb_build_object('answered', n, 'correct', c))
        from (select lvl, count(*) as n, count(*) filter (where outcome = 'correct') as c
              from ans where lvl in ('N1', 'N2', 'N3', 'N4', 'N5') group by lvl) x
      ), '{}'::jsonb),
      'categories', coalesce((
        select jsonb_object_agg(cat, jsonb_build_object('answered', n, 'correct', c))
        from (select cat, count(*) as n, count(*) filter (where outcome = 'correct') as c
              from ans group by cat) y
      ), '{}'::jsonb)
    )
  );
end;
$$;

revoke execute on function
  public.set_my_profile_extras(text, date, text),
  public.get_profile_extras(text)
from public, anon;
grant execute on function
  public.set_my_profile_extras(text, date, text),
  public.get_profile_extras(text)
to authenticated;

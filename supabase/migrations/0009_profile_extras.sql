-- =====================================================================
-- Gakuzen — My Page extras: avatar, JLPT goal, short bio, accuracy per level
--
-- profiles: avatar_emoji + avatar_color (chosen from fixed lists),
--           goal_level (N5–N1) + goal_date (the exam the student aims for),
--           bio (up to 160 characters).
-- set_my_profile_extras(...): saves them (own account only, checked).
-- get_profile_extras(username): those fields plus answered/correct
--   counts per JLPT level and per category (normal quizzes only), for the
--   progress rings and badges on My Page. Logged-in users only, like the
--   rest of the public profile — no scores of single quizzes, no credits.
--
-- HOW TO RUN: Supabase → SQL Editor → New query → paste → Run (after 0001–0008).
-- =====================================================================

alter table public.profiles
  add column avatar_emoji text,
  add column avatar_color text check (avatar_color is null or avatar_color in
    ('indigo', 'sky', 'mint', 'sun', 'coral', 'grape', 'pink', 'teal')),
  add column goal_level text check (goal_level is null or goal_level in ('N1', 'N2', 'N3', 'N4', 'N5')),
  add column goal_date date,
  add column bio text check (bio is null or length(bio) <= 160);

-- The avatars students can choose from (kept short and friendly).
create function public._avatar_emojis()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array['🐱','🐶','🦊','🐼','🐨','🐯','🦁','🐸','🐵','🐰','🐻','🐧',
               '🦉','🐢','🐬','🦄','🌸','🌻','🍙','🍣','🍵','🗻','⛩️','🎌',
               '📚','✏️','🎧','⚽','🎸','🚀','⭐','🌈']
$$;

create function public.set_my_profile_extras(
  p_avatar_emoji text, p_avatar_color text, p_goal_level text, p_goal_date date, p_bio text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
  v_bio text := nullif(trim(regexp_replace(coalesce(p_bio, ''), '\s+', ' ', 'g')), '');
begin
  if p_avatar_emoji is not null and not (p_avatar_emoji = any (public._avatar_emojis())) then
    raise exception 'invalid_avatar';
  end if;
  if p_avatar_color is not null and p_avatar_color not in ('indigo', 'sky', 'mint', 'sun', 'coral', 'grape', 'pink', 'teal') then
    raise exception 'invalid_avatar';
  end if;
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
  set avatar_emoji = p_avatar_emoji,
      avatar_color = case when p_avatar_emoji is null then null else coalesce(p_avatar_color, 'indigo') end,
      goal_level = p_goal_level,
      goal_date = case when p_goal_level is null then null else p_goal_date end,
      bio = v_bio
  where id = v_uid;
end;
$$;

create function public.get_profile_extras(p_username text)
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
      'avatar_emoji', v_p.avatar_emoji,
      'avatar_color', v_p.avatar_color,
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
  public._avatar_emojis(),
  public.set_my_profile_extras(text, text, text, date, text),
  public.get_profile_extras(text)
from public, anon;
grant execute on function
  public.set_my_profile_extras(text, text, text, date, text),
  public.get_profile_extras(text)
to authenticated;

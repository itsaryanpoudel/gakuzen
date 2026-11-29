-- =====================================================================
-- Gakuzen — My Page: study streak and study calendar
--
-- get_profile_activity(username): for the profile page — which Japan
-- calendar days the person finished a quiz (last 12 weeks, with counts),
-- the current streak (consecutive days up to today or yesterday), the
-- best streak and the total number of study days. Only dates and counts:
-- no scores, credits or private details. Logged-in users only, like the
-- rest of the public profile.
--
-- HOW TO RUN: Supabase → SQL Editor → New query → paste → Run (after 0001–0007).
-- =====================================================================

create function public.get_profile_activity(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid;
  v_today date := public.tokyo_today();
begin
  perform public.require_active_user();
  select id into v_uid from public.profiles where username = lower(p_username) and status = 'active';
  if v_uid is null then
    return null;
  end if;

  return (
    with days as (
      -- every Japan calendar day with at least one finished quiz (normal or notebook practice)
      select (s.completed_at at time zone 'Asia/Tokyo')::date as d, count(*)::int as n
      from public.quiz_sessions s
      where s.user_id = v_uid and s.status = 'completed' and s.completed_at is not null
      group by 1
    ),
    islands as (
      -- consecutive days share the same "day minus position" value
      select d, d - (row_number() over (order by d))::int as grp from days
    ),
    runs as (
      select max(d) as last_day, count(*)::int as len from islands group by grp
    )
    select jsonb_build_object(
      'today', v_today,
      'days', coalesce((select jsonb_agg(jsonb_build_object('d', d, 'n', n) order by d)
                        from days where d > v_today - 84), '[]'::jsonb),
      -- a streak is still alive today if the last study day was yesterday
      'current_streak', coalesce((select len from runs where last_day >= v_today - 1 order by last_day desc limit 1), 0),
      'best_streak', coalesce((select max(len) from runs), 0),
      'study_days', (select count(*) from days),
      'studied_today', exists (select 1 from days where d = v_today)
    )
  );
end;
$$;

revoke execute on function public.get_profile_activity(text) from public, anon;
grant execute on function public.get_profile_activity(text) to authenticated;

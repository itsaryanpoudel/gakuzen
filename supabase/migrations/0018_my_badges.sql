-- =====================================================================
-- 0018: my own won badges, with the date each was won (owner, Dec 2026)
-- =====================================================================
-- The Home page shows the badges a student has won as small icons next to
-- their level, newest first. Badges are recorded in badge_awards (0014),
-- which students cannot read directly; this read-only function returns
-- only the signed-in student's own badges (never anyone else's).
--
-- Safe to run more than once. Changes no data.

create or replace function public.my_badges()
returns table (badge_id text, earned_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := public.require_active_user();
begin
  return query
  select a.badge_id, a.earned_at
  from public.badge_awards a
  where a.user_id = v_uid and a.badge_id <> '_baseline'
  order by a.earned_at desc, a.badge_id;
end;
$$;

revoke all on function public.my_badges() from public, anon;
grant execute on function public.my_badges() to authenticated;
